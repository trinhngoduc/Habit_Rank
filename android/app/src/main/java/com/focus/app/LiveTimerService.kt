package com.focus.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import kotlin.math.max

class LiveTimerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var baseLeftSec: Int = 25 * 60
    private var anchorElapsedMs: Long = 0L
    private var isRunning: Boolean = false
    private var isBreakMode: Boolean = false
    private var taskTitle: String = ""
    private var isForegroundStarted: Boolean = false

    private val endAlertRunnable = Runnable {
        if (!isRunning) return@Runnable
        isRunning = false
        baseLeftSec = 0
        TimerAlertReceiver.showAlert(this@LiveTimerService, isBreakMode)
        stopSelfClean()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createLiveChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelfClean()
                return START_NOT_STICKY
            }
            ACTION_CMD_TOGGLE -> {
                sendTimerCommand("togglePomo")
                return START_STICKY
            }
            ACTION_CMD_SKIP -> {
                sendTimerCommand("skipBreak")
                return START_STICKY
            }
        }

        if (intent != null && intent.hasExtra(EXTRA_LEFT_SEC)) {
            baseLeftSec = intent.getIntExtra(EXTRA_LEFT_SEC, baseLeftSec).coerceAtLeast(0)
            isRunning = intent.getBooleanExtra(EXTRA_RUNNING, isRunning)
            isBreakMode = intent.getBooleanExtra(EXTRA_BREAK, isBreakMode)
            taskTitle = intent.getStringExtra(EXTRA_TASK_TITLE).orEmpty().trim()
            anchorElapsedMs = SystemClock.elapsedRealtime()
        }

        val curLeft = computeLeftSec()
        if (!isRunning && curLeft <= 0) {
            stopSelfClean()
            return START_NOT_STICKY
        }

        val notif = buildLiveNotification(curLeft)
        if (!isForegroundStarted) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
            isForegroundStarted = true
        } else {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.notify(NOTIF_ID, notif)
        }

        handler.removeCallbacks(endAlertRunnable)
        if (isRunning && curLeft > 0) {
            handler.postDelayed(endAlertRunnable, curLeft * 1000L + 250L)
        }

        isActive = true
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(endAlertRunnable)
        isForegroundStarted = false
        isActive = false
        super.onDestroy()
    }

    private fun stopSelfClean() {
        handler.removeCallbacks(endAlertRunnable)
        isForegroundStarted = false
        isActive = false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.cancel(NOTIF_ID)
        stopSelf()
    }

    private fun sendTimerCommand(cmd: String) {
        val b = Intent(ACTION_TIMER_COMMAND).apply {
            setPackage(packageName)
            putExtra(MainActivity.EXTRA_COMMAND, cmd)
        }
        sendBroadcast(b)
    }

    private fun computeLeftSec(): Int {
        if (!isRunning) return baseLeftSec
        val elapsedSec = ((SystemClock.elapsedRealtime() - anchorElapsedMs) / 1000L).toInt()
        return max(0, baseLeftSec - max(0, elapsedSec))
    }

    private fun createLiveChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val ch = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notif_live_channel_name),
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            setShowBadge(false)
            enableVibration(false)
            enableLights(false)
            setSound(null, null)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        nm.createNotificationChannel(ch)
    }

    private fun formatMmSs(sec: Int): String {
        val s = max(0, sec)
        return String.format("%02d:%02d", s / 60, s % 60)
    }

    private fun buildLiveNotification(leftSec: Int): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_COMMAND, "openPomo")
        }
        val openPi = PendingIntent.getActivity(
            this,
            10,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleIntent = Intent(this, LiveTimerService::class.java).apply {
            action = ACTION_CMD_TOGGLE
        }
        val togglePi = PendingIntent.getService(
            this,
            11,
            toggleIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, LiveTimerService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPi = PendingIntent.getService(
            this,
            12,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val title = when {
            isRunning && isBreakMode -> getString(R.string.notif_live_break_title)
            isRunning -> getString(R.string.notif_live_focus_title)
            isBreakMode -> getString(R.string.notif_live_break_paused)
            else -> getString(R.string.notif_live_focus_paused)
        }
        val sub = when {
            taskTitle.isNotEmpty() -> taskTitle
            isRunning -> getString(R.string.notif_live_tap_open)
            else -> getString(R.string.notif_live_paused_hint, formatMmSs(leftSec))
        }
        val toggleLabel = getString(if (isRunning) R.string.notif_pause_action else R.string.notif_resume_action)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val builder = Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_timer)
                .setContentTitle(title)
                .setContentText(sub)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(openPi)
                .addAction(Notification.Action.Builder(null, toggleLabel, togglePi).build())

            if (isBreakMode) {
                val skipIntent = Intent(this, LiveTimerService::class.java).apply {
                    action = ACTION_CMD_SKIP
                }
                val skipPi = PendingIntent.getService(
                    this,
                    13,
                    skipIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                builder.addAction(Notification.Action.Builder(null, getString(R.string.notif_skip_action), skipPi).build())
            }
            builder.addAction(Notification.Action.Builder(null, getString(R.string.notif_close_action), stopPi).build())

            val extras = Bundle()
            if (isRunning && leftSec > 0) {
                builder.setWhen(System.currentTimeMillis() + leftSec * 1000L)
                builder.setShowWhen(true)
                builder.setUsesChronometer(true)
                builder.setChronometerCountDown(true)
                // Do NOT set shortCriticalText while running so Android 16 / ColorOS 16 Live Alerts
                // displays the live ticking MM:SS countdown chronometer inside the status-bar capsule.
                applyAndroid16LiveUpdateFlags(builder, extras, null)
            } else {
                builder.setShowWhen(false)
                builder.setUsesChronometer(false)
                applyAndroid16LiveUpdateFlags(builder, extras, formatMmSs(leftSec))
            }
            return builder.build()
        }

        val compat = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle(title)
            .setContentText(sub)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPi)
            .addAction(0, toggleLabel, togglePi)
            .addAction(0, getString(R.string.notif_close_action), stopPi)

        if (isRunning && leftSec > 0) {
            compat.setWhen(System.currentTimeMillis() + leftSec * 1000L)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
        } else {
            compat.setShowWhen(false).setUsesChronometer(false)
        }
        return compat.build()
    }

    private fun applyAndroid16LiveUpdateFlags(
        builder: Notification.Builder,
        extras: Bundle,
        criticalText: String?
    ) {
        extras.putBoolean("android.requestPromotedOngoing", true)
        try {
            val m = builder.javaClass.getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType)
            m.invoke(builder, true)
        } catch (_: Throwable) {
        }
        if (!criticalText.isNullOrEmpty()) {
            extras.putCharSequence("android.shortCriticalText", criticalText)
            try {
                val m = builder.javaClass.getMethod("setShortCriticalText", CharSequence::class.java)
                m.invoke(builder, criticalText)
            } catch (_: Throwable) {
            }
        }
        builder.addExtras(extras)
    }

    companion object {
        const val ACTION_START_OR_UPDATE = "com.focus.app.action.LIVE_TIMER_UPDATE"
        const val ACTION_STOP = "com.focus.app.action.LIVE_TIMER_STOP"
        const val ACTION_CMD_TOGGLE = "com.focus.app.action.LIVE_CMD_TOGGLE"
        const val ACTION_CMD_SKIP = "com.focus.app.action.LIVE_CMD_SKIP"
        const val ACTION_TIMER_COMMAND = "com.focus.app.action.TIMER_COMMAND"

        const val EXTRA_LEFT_SEC = "left_sec"
        const val EXTRA_RUNNING = "running"
        const val EXTRA_BREAK = "is_break"
        const val EXTRA_TASK_TITLE = "task_title"

        private const val CHANNEL_ID = "focus_live_alerts"
        private const val NOTIF_ID = 2050

        @Volatile
        var isActive: Boolean = false
            private set

        fun getLiveAlertsCapability(context: Context): String {
            if (Build.VERSION.SDK_INT < 36) return "notif_only"
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            return try {
                val m = nm.javaClass.getMethod("canPostPromotedNotifications")
                val ok = m.invoke(nm) as? Boolean == true
                if (ok) "promoted" else "needs_permission"
            } catch (_: Throwable) {
                "notif_only"
            }
        }
    }
}
