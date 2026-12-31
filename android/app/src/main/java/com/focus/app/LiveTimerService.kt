package com.focus.app

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import kotlin.math.abs
import kotlin.math.max

class LiveTimerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private var baseLeftSec: Int = 25 * 60
    private var totalSec: Int = 25 * 60
    private var anchorElapsedMs: Long = 0L
    private var anchorEndElapsedMs: Long = 0L
    private var anchorWallEndMs: Long = 0L
    private var alertToken: Long = 0L
    private var isRunning: Boolean = false
    private var isBreakMode: Boolean = false
    private var showSeconds: Boolean = true
    private var taskTitle: String = ""
    private var isForegroundStarted: Boolean = false

    private var lastNotifiedPillText: String = ""
    private var lastNotifiedRunning: Boolean = false
    private var lastNotifiedBreak: Boolean = false
    private var lastNotifiedShowSeconds: Boolean = true
    private var lastNotifiedTaskTitle: String = ""
    private var lastNotifiedTotalSec: Int = -1

    private val badgeCache = HashMap<Int, Bitmap>()
    private val openPi: PendingIntent by lazy {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_COMMAND, "openPomo")
        }
        PendingIntent.getActivity(this, 10, openIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    private val togglePi: PendingIntent by lazy {
        val toggleIntent = Intent(this, LiveTimerService::class.java).apply { action = ACTION_CMD_TOGGLE }
        PendingIntent.getService(this, 11, toggleIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    private val stopPi: PendingIntent by lazy {
        val stopIntent = Intent(this, LiveTimerService::class.java).apply { action = ACTION_STOP }
        PendingIntent.getService(this, 12, stopIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    private val skipPi: PendingIntent by lazy {
        val skipIntent = Intent(this, LiveTimerService::class.java).apply { action = ACTION_CMD_SKIP }
        PendingIntent.getService(this, 13, skipIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private val tickRunnable = object : Runnable {
        override fun run() {
            if (!isRunning) return
            val curLeft = computeLeftSec()
            if (curLeft <= 0) {
                // Verify with authoritative TimerAlertReceiver state before firing to avoid premature or duplicate alerts
                val authRem = if (alertToken > 0L) {
                    TimerAlertReceiver.checkRemainingSecForToken(this@LiveTimerService, alertToken)
                } else {
                    0
                }
                if (authRem > 1) {
                    anchorElapsedMs = SystemClock.elapsedRealtime()
                    anchorEndElapsedMs = anchorElapsedMs + authRem * 1000L
                    anchorWallEndMs = System.currentTimeMillis() + authRem * 1000L
                    baseLeftSec = authRem
                    handler.postDelayed(this, computeNextTickDelayMs())
                    return
                }
                isRunning = false
                baseLeftSec = 0
                if (alertToken > 0L) {
                    TimerAlertReceiver.showAlertFromService(this@LiveTimerService, isBreakMode, alertToken)
                }
                stopSelfClean()
                return
            }
            val curPillText = formatPillText(curLeft)
            if (curPillText != lastNotifiedPillText) {
                val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.notify(NOTIF_ID, buildLiveNotification(curLeft, curPillText))
                markNotified(curPillText)
            }
            handler.postDelayed(this, computeNextTickDelayMs())
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createLiveChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Prevent zombie 25:00 notifications when Android attempts to restart a killed service with null intent
        if (intent == null) {
            if (!isForegroundStarted || !isRunning || !TimerAlertReceiver.isAlertActive(this)) {
                stopSelfClean()
            }
            return START_NOT_STICKY
        }

        when (intent.action) {
            ACTION_STOP -> {
                stopSelfClean()
                return START_NOT_STICKY
            }
            ACTION_CMD_TOGGLE -> {
                sendTimerCommand("togglePomo")
                return START_NOT_STICKY
            }
            ACTION_CMD_SKIP -> {
                sendTimerCommand("skipBreak")
                return START_NOT_STICKY
            }
        }

        var significantTimeJump = false
        if (intent.hasExtra(EXTRA_LEFT_SEC)) {
            val prevCurLeft = computeLeftSec()
            val prevRunning = isRunning
            val prevBreak = isBreakMode
            val prevTotal = totalSec
            val prevToken = alertToken

            val incomingLeft = intent.getIntExtra(EXTRA_LEFT_SEC, baseLeftSec).coerceAtLeast(0)
            val incomingTotal = intent.getIntExtra(EXTRA_TOTAL_SEC, 0)
            val resolvedTotal = when {
                incomingTotal > 0 -> max(incomingTotal, incomingLeft)
                totalSec >= incomingLeft && totalSec > 0 -> totalSec
                else -> max(1, incomingLeft)
            }
            val incomingRunning = intent.getBooleanExtra(EXTRA_RUNNING, isRunning)
            val incomingBreak = intent.getBooleanExtra(EXTRA_BREAK, isBreakMode)
            val incomingShowSec = intent.getBooleanExtra(EXTRA_SHOW_SECONDS, showSeconds)
            val incomingTitle = intent.getStringExtra(EXTRA_TASK_TITLE).orEmpty().trim()
            val incomingToken = intent.getLongExtra(EXTRA_ALERT_TOKEN, if (incomingRunning) prevToken else 0L)
            val incomingEndElapsed = intent.getLongExtra(EXTRA_END_ELAPSED_MS, 0L)

            significantTimeJump = isForegroundStarted && abs(prevCurLeft - incomingLeft) > 2
            val tokenChanged = incomingRunning && incomingToken > 0L && incomingToken != prevToken
            val shouldReanchor = !isForegroundStarted ||
                prevRunning != incomingRunning ||
                prevBreak != incomingBreak ||
                prevTotal != resolvedTotal ||
                significantTimeJump ||
                tokenChanged ||
                anchorWallEndMs <= 0L

            totalSec = resolvedTotal
            isRunning = incomingRunning
            isBreakMode = incomingBreak
            showSeconds = incomingShowSec
            taskTitle = incomingTitle
            alertToken = if (incomingRunning) incomingToken else 0L

            if (shouldReanchor) {
                val nowElapsed = SystemClock.elapsedRealtime()
                val nowWall = System.currentTimeMillis()
                baseLeftSec = incomingLeft
                anchorElapsedMs = nowElapsed
                if (incomingRunning && incomingEndElapsed > nowElapsed) {
                    anchorEndElapsedMs = incomingEndElapsed
                    anchorWallEndMs = nowWall + (incomingEndElapsed - nowElapsed)
                } else if (incomingRunning) {
                    anchorEndElapsedMs = nowElapsed + incomingLeft * 1000L
                    anchorWallEndMs = nowWall + incomingLeft * 1000L
                } else {
                    anchorEndElapsedMs = 0L
                    anchorWallEndMs = 0L
                }
            }
        } else if (intent.hasExtra(EXTRA_SHOW_SECONDS)) {
            showSeconds = intent.getBooleanExtra(EXTRA_SHOW_SECONDS, showSeconds)
        }

        val curLeft = computeLeftSec()
        if (!isRunning && curLeft <= 0) {
            stopSelfClean()
            return START_NOT_STICKY
        }

        val curPillText = formatPillText(curLeft)
        val visualStateChanged = !isForegroundStarted ||
            significantTimeJump ||
            curPillText != lastNotifiedPillText ||
            isRunning != lastNotifiedRunning ||
            isBreakMode != lastNotifiedBreak ||
            showSeconds != lastNotifiedShowSeconds ||
            taskTitle != lastNotifiedTaskTitle ||
            totalSec != lastNotifiedTotalSec

        if (visualStateChanged) {
            val notif = buildLiveNotification(curLeft, curPillText)
            markNotified(curPillText)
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
        }

        handler.removeCallbacks(tickRunnable)
        if (isRunning && curLeft > 0) {
            handler.postDelayed(tickRunnable, computeNextTickDelayMs())
        }

        isActive = true
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(tickRunnable)
        isForegroundStarted = false
        isActive = false
        badgeCache.values.forEach { if (!it.isRecycled) it.recycle() }
        badgeCache.clear()
        super.onDestroy()
    }

    private fun stopSelfClean() {
        handler.removeCallbacks(tickRunnable)
        isForegroundStarted = false
        isActive = false
        alertToken = 0L
        anchorEndElapsedMs = 0L
        lastNotifiedPillText = ""
        lastNotifiedTotalSec = -1
        anchorWallEndMs = 0L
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

    private fun markNotified(pillText: String) {
        lastNotifiedPillText = pillText
        lastNotifiedRunning = isRunning
        lastNotifiedBreak = isBreakMode
        lastNotifiedShowSeconds = showSeconds
        lastNotifiedTaskTitle = taskTitle
        lastNotifiedTotalSec = totalSec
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
        if (anchorEndElapsedMs > 0L) {
            val remMs = anchorEndElapsedMs - SystemClock.elapsedRealtime()
            return if (remMs <= 0L) 0 else ((remMs + 999L) / 1000L).toInt()
        }
        val elapsedSec = ((SystemClock.elapsedRealtime() - anchorElapsedMs) / 1000L).toInt()
        return max(0, baseLeftSec - max(0, elapsedSec))
    }

    private fun computeNextTickDelayMs(): Long {
        if (anchorEndElapsedMs > 0L) {
            val remMs = anchorEndElapsedMs - SystemClock.elapsedRealtime()
            if (remMs <= 0L) return 80L
            val mod = remMs % 1000L
            return (if (mod == 0L) 1000L else mod).coerceIn(80L, 1000L)
        }
        val elapsedMs = max(0L, SystemClock.elapsedRealtime() - anchorElapsedMs)
        return (1000L - (elapsedMs % 1000L)).coerceIn(80L, 1000L)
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

    private fun formatCompactMinutes(sec: Int): String {
        val s = max(0, sec)
        return when {
            s >= 60 -> "${(s + 59) / 60}p"
            s > 0 -> "<1p"
            else -> "0p"
        }
    }

    private fun toFixedWidthDigits(text: String): String {
        val sb = StringBuilder(text.length)
        for (ch in text) {
            if (ch in '0'..'9') {
                sb.append(('\uFF10'.code + (ch - '0')).toChar())
            } else {
                sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun formatPillText(sec: Int): String {
        return if (showSeconds) toFixedWidthDigits(formatMmSs(sec)) else formatCompactMinutes(sec)
    }

    private fun modeAccentColor(): Int {
        return if (isBreakMode) COLOR_BREAK_ACCENT else COLOR_FOCUS_ACCENT
    }

    private fun getModeBadgeBitmap(breakMode: Boolean, running: Boolean): Bitmap {
        val key = (if (breakMode) 2 else 0) or (if (running) 1 else 0)
        badgeCache[key]?.let { if (!it.isRecycled) return it }

        val size = 96
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val bgColor = if (breakMode) COLOR_BREAK_ACCENT else COLOR_FOCUS_ACCENT

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = bgColor
            style = Paint.Style.FILL
        }
        canvas.drawCircle(size / 2f, size / 2f, size / 2f - 2f, bgPaint)

        val fgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            style = Paint.Style.STROKE
            strokeWidth = 6.5f
            strokeCap = Paint.Cap.ROUND
        }
        val ringRect = RectF(22f, 22f, size - 22f, size - 22f)
        if (running) {
            canvas.drawArc(ringRect, -90f, 300f, false, fgPaint)
            canvas.drawLine(48f, 48f, 48f, 32f, fgPaint)
            canvas.drawLine(48f, 48f, 61f, 48f, fgPaint)
        } else {
            val fillWhite = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                style = Paint.Style.FILL
            }
            canvas.drawRoundRect(RectF(33f, 29f, 43f, 67f), 4f, 4f, fillWhite)
            canvas.drawRoundRect(RectF(53f, 29f, 63f, 67f), 4f, 4f, fillWhite)
        }

        badgeCache[key] = bmp
        return bmp
    }

    private fun buildLiveNotification(leftSec: Int, pillText: String): Notification {
        val mmSs = formatMmSs(leftSec)
        val accentColor = modeAccentColor()
        val badgeBmp = getModeBadgeBitmap(isBreakMode, isRunning)
        val targetWhenMs = if (anchorWallEndMs > 0L) anchorWallEndMs else (System.currentTimeMillis() + leftSec * 1000L)

        val title = when {
            isRunning && isBreakMode -> getString(R.string.notif_live_break_title)
            isRunning -> getString(R.string.notif_live_focus_title)
            isBreakMode -> getString(R.string.notif_live_break_paused, mmSs)
            else -> getString(R.string.notif_live_focus_paused, mmSs)
        }
        val sub = when {
            taskTitle.isNotEmpty() -> taskTitle
            isRunning && isBreakMode -> getString(R.string.notif_live_break_tap_open)
            isRunning -> getString(R.string.notif_live_tap_open)
            else -> getString(R.string.notif_live_paused_hint, mmSs)
        }
        val toggleLabel = getString(if (isRunning) R.string.notif_pause_action else R.string.notif_resume_action)
        val smallIconRes = if (isBreakMode) R.drawable.ic_stat_break else R.drawable.ic_stat_timer

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val builder = Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(smallIconRes)
                .setLargeIcon(badgeBmp)
                .setColor(accentColor)
                .setColorized(false)
                .setContentTitle(title)
                .setContentText(sub)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(openPi)
                .addAction(Notification.Action.Builder(null, toggleLabel, togglePi).build())

            if (isBreakMode) {
                builder.addAction(Notification.Action.Builder(null, getString(R.string.notif_skip_action), skipPi).build())
            }
            builder.addAction(Notification.Action.Builder(null, getString(R.string.notif_close_action), stopPi).build())

            val extras = Bundle()
            if (isRunning && leftSec > 0) {
                builder.setWhen(targetWhenMs)
                builder.setShowWhen(true)
                builder.setUsesChronometer(true)
                builder.setChronometerCountDown(true)
            } else {
                builder.setShowWhen(false)
                builder.setUsesChronometer(false)
            }

            applyAndroid16LiveUpdateFlags(builder, extras, pillText, leftSec, accentColor)
            return builder.build()
        }

        val compat = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(smallIconRes)
            .setLargeIcon(badgeBmp)
            .setColor(accentColor)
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
            compat.setWhen(targetWhenMs)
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
        criticalText: String,
        leftSec: Int,
        accentColor: Int
    ) {
        extras.putBoolean("android.requestPromotedOngoing", true)
        try {
            val m = builder.javaClass.getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType)
            m.invoke(builder, true)
        } catch (_: Throwable) {
        }

        extras.putString("android.shortCriticalText", criticalText)
        try {
            val m = builder.javaClass.getMethod("setShortCriticalText", String::class.java)
            m.invoke(builder, criticalText)
        } catch (_: Throwable) {
            try {
                val m2 = builder.javaClass.getMethod("setShortCriticalText", CharSequence::class.java)
                m2.invoke(builder, criticalText)
            } catch (_: Throwable) {
            }
        }

        if (Build.VERSION.SDK_INT >= 36) {
            applyProgressStyleIfAvailable(builder, leftSec, accentColor)
        }
        builder.addExtras(extras)
    }

    private fun applyProgressStyleIfAvailable(
        builder: Notification.Builder,
        leftSec: Int,
        accentColor: Int
    ) {
        try {
            val styleCls = Class.forName("android.app.Notification\$ProgressStyle")
            val segCls = Class.forName("android.app.Notification\$ProgressStyle\$Segment")
            val style = styleCls.getDeclaredConstructor().newInstance()

            val safeTotal = max(1, totalSec)
            val elapsed = (safeTotal - leftSec).coerceIn(0, safeTotal)

            val seg = segCls.getDeclaredConstructor(Int::class.javaPrimitiveType).newInstance(safeTotal)
            segCls.getMethod("setColor", Int::class.javaPrimitiveType).invoke(seg, accentColor)
            val segments = ArrayList<Any>(1)
            segments.add(seg)

            try {
                styleCls.getMethod("setStyledByProgress", Boolean::class.javaPrimitiveType).invoke(style, true)
            } catch (_: Throwable) {
            }
            styleCls.getMethod("setProgressSegments", MutableList::class.java).invoke(style, segments)
            styleCls.getMethod("setProgress", Int::class.javaPrimitiveType).invoke(style, elapsed)
            builder.javaClass.getMethod("setStyle", Notification.Style::class.java).invoke(builder, style)
        } catch (_: Throwable) {
        }
    }

    companion object {
        const val ACTION_START_OR_UPDATE = "com.focus.app.action.LIVE_TIMER_UPDATE"
        const val ACTION_STOP = "com.focus.app.action.LIVE_TIMER_STOP"
        const val ACTION_CMD_TOGGLE = "com.focus.app.action.LIVE_CMD_TOGGLE"
        const val ACTION_CMD_SKIP = "com.focus.app.action.LIVE_CMD_SKIP"
        const val ACTION_TIMER_COMMAND = "com.focus.app.action.TIMER_COMMAND"

        const val EXTRA_LEFT_SEC = "left_sec"
        const val EXTRA_TOTAL_SEC = "total_sec"
        const val EXTRA_RUNNING = "running"
        const val EXTRA_BREAK = "is_break"
        const val EXTRA_SHOW_SECONDS = "show_seconds"
        const val EXTRA_TASK_TITLE = "task_title"
        const val EXTRA_ALERT_TOKEN = "alert_token"
        const val EXTRA_END_ELAPSED_MS = "end_elapsed_ms"

        private const val CHANNEL_ID = "focus_live_alerts"
        private const val NOTIF_ID = 2050

        private const val COLOR_FOCUS_ACCENT = 0xFF4F6EF7.toInt()
        private const val COLOR_BREAK_ACCENT = 0xFF10B981.toInt()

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
