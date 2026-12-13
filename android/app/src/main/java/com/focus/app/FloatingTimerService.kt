package com.focus.app

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.view.Choreographer
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.TextView
import androidx.core.app.NotificationCompat
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

class FloatingTimerService : Service() {

    private lateinit var windowManager: WindowManager
    private var overlayView: View? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var dotView: View? = null
    private var timeTextView: TextView? = null

    private val handler = Handler(Looper.getMainLooper())
    private var baseLeftSec: Int = 25 * 60
    private var anchorElapsedMs: Long = 0L
    private var isRunning: Boolean = false
    private var isBreakMode: Boolean = false
    private var isForegroundStarted: Boolean = false
    private var lastRenderedSec: Int = -1
    private var lastRenderedBreak: Boolean? = null
    private var pendingFrameUpdate: Boolean = false

    private val choreographer: Choreographer by lazy { Choreographer.getInstance() }
    private val frameCallback = Choreographer.FrameCallback {
        pendingFrameUpdate = false
        val v = overlayView ?: return@FrameCallback
        val lp = layoutParams ?: return@FrameCallback
        try {
            windowManager.updateViewLayout(v, lp)
        } catch (_: Exception) {
        }
    }

    private val tickRunnable = object : Runnable {
        override fun run() {
            renderOverlayTime()
            val sec = computeLeftSec()
            if (isRunning && sec > 0) {
                val elapsedMs = max(0L, SystemClock.elapsedRealtime() - anchorElapsedMs)
                val delayMs = (1000L - (elapsedMs % 1000L)).coerceIn(40L, 1000L)
                handler.postDelayed(this, delayMs)
            } else if (isRunning && sec == 0) {
                isRunning = false
                baseLeftSec = 0
                TimerAlertReceiver.showAlert(this@FloatingTimerService, isBreakMode)
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelfClean()
            return START_NOT_STICKY
        }

        if (intent != null && intent.hasExtra(EXTRA_LEFT_SEC)) {
            baseLeftSec = intent.getIntExtra(EXTRA_LEFT_SEC, baseLeftSec).coerceAtLeast(0)
            isRunning = intent.getBooleanExtra(EXTRA_RUNNING, isRunning)
            isBreakMode = intent.getBooleanExtra(EXTRA_BREAK, isBreakMode)
            anchorElapsedMs = SystemClock.elapsedRealtime()
        }

        ensureForeground()
        ensureOverlayAttached()
        renderOverlayTime()

        handler.removeCallbacks(tickRunnable)
        if (isRunning && computeLeftSec() > 0) {
            handler.postDelayed(tickRunnable, 1000L)
        }

        isOverlayActive = true
        sendOverlayBroadcast(true)
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(tickRunnable)
        removeOverlay()
        isForegroundStarted = false
        isOverlayActive = false
        sendOverlayBroadcast(false)
        super.onDestroy()
    }

    private fun stopSelfClean() {
        handler.removeCallbacks(tickRunnable)
        removeOverlay()
        isForegroundStarted = false
        isOverlayActive = false
        sendOverlayBroadcast(false)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        stopSelf()
    }

    private fun sendOverlayBroadcast(isOpen: Boolean) {
        val b = Intent(ACTION_STATE_CHANGED).apply {
            setPackage(packageName)
            putExtra(EXTRA_IS_OPEN, isOpen)
        }
        sendBroadcast(b)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val ch = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notif_channel_name),
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            setShowBadge(false)
            enableVibration(false)
            setSound(null, null)
        }
        nm.createNotificationChannel(ch)
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_COMMAND, "openPomo")
        }
        val openPi = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val closeIntent = Intent(this, FloatingTimerService::class.java).apply {
            action = ACTION_STOP
        }
        val closePi = PendingIntent.getService(
            this,
            1,
            closeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle(getString(R.string.app_name))
            .setContentText(getString(R.string.notif_floating_running))
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openPi)
            .addAction(0, getString(R.string.notif_close_action), closePi)
            .build()
    }

    private fun ensureForeground() {
        if (isForegroundStarted) return
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIF_ID, notification)
        }
        isForegroundStarted = true
    }

    @SuppressLint("ClickableViewAccessibility", "InflateParams")
    private fun ensureOverlayAttached() {
        if (overlayView != null) return

        val view = LayoutInflater.from(this).inflate(R.layout.floating_timer, null)
        dotView = view.findViewById(R.id.floatingDot)
        timeTextView = view.findViewById(R.id.floatingTime)

        val dm = resources.displayMetrics
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        val defaultX = max(dp(8), dm.widthPixels - dp(86))
        val defaultY = dp(48)
        val savedX = prefs.getInt(PREF_X, defaultX)
        val savedY = prefs.getInt(PREF_Y, defaultY)

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
            x = max(0, min(dm.widthPixels - dp(76), savedX))
            y = max(0, min(dm.heightPixels - dp(40), savedY))
        }

        val touchSlop = ViewConfiguration.get(this).scaledTouchSlop.toFloat()
        var startRawX = 0f
        var startRawY = 0f
        var startX = 0
        var startY = 0
        var moved = false

        var maxX = dm.widthPixels - dp(76)
        var maxY = dm.heightPixels - dp(40)
        var cachedW = dp(76)
        var cachedH = dp(28)

        view.setOnTouchListener { v, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    startRawX = event.rawX
                    startRawY = event.rawY
                    startX = params.x
                    startY = params.y
                    moved = false
                    cachedW = if (v.width > 0) v.width else dp(76)
                    cachedH = if (v.height > 0) v.height else dp(28)
                    val curDm = resources.displayMetrics
                    maxX = max(dp(4), curDm.widthPixels - cachedW - dp(4))
                    maxY = max(0, curDm.heightPixels - cachedH - dp(8))
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = event.rawX - startRawX
                    val dy = event.rawY - startRawY
                    if (!moved && hypot(dx, dy) > touchSlop) {
                        moved = true
                    }
                    if (moved) {
                        params.x = max(dp(4), min(maxX, (startX + dx).toInt()))
                        params.y = max(0, min(maxY, (startY + dy).toInt()))
                        if (!pendingFrameUpdate) {
                            pendingFrameUpdate = true
                            choreographer.postFrameCallback(frameCallback)
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (pendingFrameUpdate) {
                        choreographer.removeFrameCallback(frameCallback)
                        pendingFrameUpdate = false
                        try {
                            windowManager.updateViewLayout(v, params)
                        } catch (_: Exception) {
                        }
                    }
                    if (moved) {
                        prefs.edit().putInt(PREF_X, params.x).putInt(PREF_Y, params.y).apply()
                    } else {
                        val openApp = Intent(this, MainActivity::class.java).apply {
                            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
                            putExtra(MainActivity.EXTRA_COMMAND, "openPomo")
                        }
                        startActivity(openApp)
                    }
                    true
                }
                MotionEvent.ACTION_CANCEL -> {
                    if (pendingFrameUpdate) {
                        choreographer.removeFrameCallback(frameCallback)
                        pendingFrameUpdate = false
                    }
                    true
                }
                else -> false
            }
        }

        windowManager.addView(view, params)
        overlayView = view
        layoutParams = params
    }

    private fun removeOverlay() {
        if (pendingFrameUpdate) {
            choreographer.removeFrameCallback(frameCallback)
            pendingFrameUpdate = false
        }
        val v = overlayView ?: return
        try {
            windowManager.removeView(v)
        } catch (_: Exception) {
        }
        overlayView = null
        layoutParams = null
        dotView = null
        timeTextView = null
        lastRenderedSec = -1
        lastRenderedBreak = null
    }

    private fun computeLeftSec(): Int {
        if (!isRunning) return baseLeftSec
        val elapsedSec = ((SystemClock.elapsedRealtime() - anchorElapsedMs) / 1000L).toInt()
        return max(0, baseLeftSec - max(0, elapsedSec))
    }

    private fun renderOverlayTime() {
        val sec = computeLeftSec()
        if (sec != lastRenderedSec) {
            lastRenderedSec = sec
            val m = sec / 60
            val r = sec % 60
            timeTextView?.text = String.format("%02d:%02d", m, r)
        }
        if (isBreakMode != lastRenderedBreak) {
            lastRenderedBreak = isBreakMode
            val dotBg = dotView?.background as? GradientDrawable
            dotBg?.setColor(if (isBreakMode) 0xFF34D399.toInt() else 0xFF6482FF.toInt())
        }
    }

    private fun dp(value: Int): Int {
        return (value * resources.displayMetrics.density).toInt()
    }

    companion object {
        const val ACTION_START_OR_UPDATE = "com.focus.app.action.START_OR_UPDATE"
        const val ACTION_STOP = "com.focus.app.action.STOP"
        const val ACTION_STATE_CHANGED = "com.focus.app.action.OVERLAY_STATE_CHANGED"
        const val EXTRA_LEFT_SEC = "left_sec"
        const val EXTRA_RUNNING = "running"
        const val EXTRA_BREAK = "is_break"
        const val EXTRA_IS_OPEN = "is_open"

        private const val CHANNEL_ID = "focus_floating_timer"
        private const val NOTIF_ID = 2048
        private const val PREFS_NAME = "focus_prefs"
        private const val PREF_X = "overlay_x"
        private const val PREF_Y = "overlay_y"

        @Volatile
        var isOverlayActive: Boolean = false
            private set
    }
}
