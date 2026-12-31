package com.focus.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.max

class MainActivity : AppCompatActivity() {

    private lateinit var rootView: FrameLayout
    private lateinit var webView: WebView
    private val timerStateLock = Any()
    private val bridgeGen = AtomicLong(0L)
    @Volatile private var lastLeftSec: Int = 25 * 60
    @Volatile private var lastTotalSec: Int = 25 * 60
    @Volatile private var lastRunning: Boolean = false
    @Volatile private var lastBreak: Boolean = false
    @Volatile private var lastDirty: Boolean = false
    @Volatile private var lastTaskTitle: String = ""
    @Volatile private var lastAlertToken: Long = 0L
    @Volatile private var lastEndElapsedMs: Long = 0L
    @Volatile private var liveAlertsEnabled: Boolean = true
    @Volatile private var liveAlertShowSec: Boolean = true
    @Volatile private var pageLoaded: Boolean = false
    @Volatile private var pendingCommand: String? = null
    private var askedNotifForLive: Boolean = false
    private var pendingAuthNonce: String? = null

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted && liveAlertsEnabled && (lastRunning || (lastDirty && lastLeftSec > 0))) {
            syncLiveTimerService()
        }
        val q = if (granted) "true" else "false"
        webView.post {
            webView.evaluateJavascript(
                "window.__focusAndroidNotifPerm && window.__focusAndroidNotifPerm($q);",
                null
            )
        }
    }

    private val timerCommandReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == LiveTimerService.ACTION_TIMER_COMMAND) {
                val cmd = intent.getStringExtra(EXTRA_COMMAND).orEmpty()
                if (cmd.isNotEmpty()) {
                    val quoted = JSONObject.quote(cmd)
                    webView.post {
                        webView.evaluateJavascript(
                            "window.__focusAndroidCommand && window.__focusAndroidCommand($quoted);",
                            null
                        )
                    }
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        rootView = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
        rootView.addView(webView)
        setContentView(rootView)

        applySystemBarAppearance()
        ViewCompat.setOnApplyWindowInsetsListener(rootView) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(
                max(bars.left, ime.left),
                bars.top,
                max(bars.right, ime.right),
                max(bars.bottom, ime.bottom)
            )
            WindowInsetsCompat.CONSUMED
        }

        val prefs = getSharedPreferences("focus_prefs", MODE_PRIVATE)
        liveAlertsEnabled = prefs.getBoolean("live_alerts_enabled", true)
        liveAlertShowSec = prefs.getBoolean("live_alert_sec", true)

        configureWebView()
        TimerAlertReceiver.ensureAlertChannel(this)
        HabitReminderReceiver.ensureChannel(this)

        ContextCompat.registerReceiver(
            this,
            timerCommandReceiver,
            IntentFilter(LiveTimerService.ACTION_TIMER_COMMAND),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    moveTaskToBack(true)
                }
            }
        })

        handleIncomingIntent(intent)
        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(BuildConfig.FOCUS_URL)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applySystemBarAppearance()
    }

    override fun onResume() {
        super.onResume()
        if (pageLoaded) {
            webView.post {
                webView.evaluateJavascript(
                    "window.__focusAndroidResumed && window.__focusAndroidResumed();",
                    null
                )
            }
        }
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(timerCommandReceiver)
        } catch (_: IllegalArgumentException) {
        }
        super.onDestroy()
    }

    private fun applySystemBarAppearance() {
        val nightMask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        val isDark = nightMask == Configuration.UI_MODE_NIGHT_YES
        val surfaceColor = if (isDark) 0xFF151A26.toInt() else 0xFFFFFFFF.toInt()
        rootView.setBackgroundColor(surfaceColor)
        webView.setBackgroundColor(surfaceColor)
        window.decorView.setBackgroundColor(surfaceColor)
        WindowCompat.getInsetsController(window, window.decorView)?.apply {
            isAppearanceLightStatusBars = !isDark
            isAppearanceLightNavigationBars = !isDark
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            @Suppress("DEPRECATION")
            run {
                window.statusBarColor = Color.TRANSPARENT
                window.navigationBarColor = if (!isDark && Build.VERSION.SDK_INT < Build.VERSION_CODES.O_MR1) {
                    0xFF151A26.toInt()
                } else {
                    Color.TRANSPARENT
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val s = webView.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.databaseEnabled = true
        s.mediaPlaybackRequiresUserGesture = false
        s.useWideViewPort = true
        s.loadWithOverviewMode = true
        s.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        s.userAgentString = s.userAgentString.replace("; wv", "")

        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, true)
        }

        webView.addJavascriptInterface(FocusAndroidBridge(), "__FocusAndroidNative")

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                pageLoaded = false
                injectBridgeShim()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                pageLoaded = true
                injectBridgeShim()
                flushPendingCommand()
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase().orEmpty()
                if (scheme == "focusapp") {
                    handleAuthCallbackUri(uri)
                    return true
                }
                if (scheme != "http" && scheme != "https") {
                    return try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        true
                    }
                }
                if (isInAppOrigin(uri)) {
                    return false
                }
                return try {
                    CustomTabsIntent.Builder().build().launchUrl(this@MainActivity, uri)
                    true
                } catch (_: Exception) {
                    false
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    val failedUrl = request.url?.toString().orEmpty()
                    if (!failedUrl.startsWith("data:")) {
                        loadOfflineFallback(failedUrl)
                    }
                }
            }
        }
    }

    private fun isInAppOrigin(uri: Uri): Boolean {
        val host = uri.host?.lowercase().orEmpty()
        val appHost = Uri.parse(BuildConfig.FOCUS_URL).host?.lowercase().orEmpty()
        if (appHost.isNotEmpty() && host == appHost) return true
        if (host == "accounts.google.com" || host.endsWith(".google.com")) return true
        if (host.endsWith(".firebaseapp.com") || host.endsWith(".web.app")) return true
        return false
    }

    private fun injectBridgeShim() {
        val shim = """
            (function(){
              var n = window.__FocusAndroidNative;
              if (!n || window.FocusAndroid) return;
              window.FocusAndroid = {
                isAndroid: true,
                updateTimer: function(l, r, b){ n.updateTimer(Number(l)||0, !!r, !!b); },
                updateTimerState: function(l, r, b, dirty, taskTitle, liveAlert){ n.updateTimerState(Number(l)||0, !!r, !!b, !!dirty, String(taskTitle||''), liveAlert !== false); },
                updateLiveTimer: function(l, tot, r, b, dirty, taskTitle, liveAlert){ n.updateLiveTimer(Number(l)||0, Number(tot)||0, !!r, !!b, !!dirty, String(taskTitle||''), liveAlert !== false); },
                isLiveAlertsEnabled: function(){ return !!n.isLiveAlertsEnabled(); },
                setLiveAlertsEnabled: function(v){ return !!n.setLiveAlertsEnabled(!!v); },
                isLiveAlertShowSeconds: function(){ return !!n.isLiveAlertShowSeconds(); },
                setLiveAlertShowSeconds: function(v){ return !!n.setLiveAlertShowSeconds(!!v); },
                getLiveAlertsCapability: function(){ return String(n.getLiveAlertsCapability()||'notif_only'); },
                openLiveAlertsSettings: function(){ return !!n.openLiveAlertsSettings(); },
                hasNotificationPermission: function(){ return !!n.hasNotificationPermission(); },
                requestNotificationPermission: function(){ return !!n.requestNotificationPermission(); },
                scheduleHabitReminders: function(json){ return !!n.scheduleHabitReminders(String(json||'[]')); },
                clearHabitReminders: function(){ return !!n.clearHabitReminders(); },
                showHabitNotification: function(title, body, tag, urgent){ return !!n.showHabitNotification(String(title||''), String(body||''), String(tag||'habit-test'), !!urgent); },
                signInWithGoogle: function(nonce){ return !!n.signInWithGoogle(String(nonce||'')); },
                getAppVersion: function(){ return String(n.getAppVersion()||''); }
              };
            })();
        """.trimIndent()
        webView.evaluateJavascript(shim, null)
    }

    private fun flushPendingCommand() {
        val cmd = pendingCommand ?: return
        pendingCommand = null
        val quoted = JSONObject.quote(cmd)
        webView.postDelayed({
            webView.evaluateJavascript(
                "window.__focusAndroidCommand && window.__focusAndroidCommand($quoted);",
                null
            )
        }, 120L)
    }

    private fun handleIncomingIntent(intent: Intent?) {
        val data = intent?.data
        if (data != null && data.scheme == "focusapp") {
            handleAuthCallbackUri(data)
            return
        }
        val cmd = intent?.getStringExtra(EXTRA_COMMAND)
        if (cmd == "openPomo" || cmd == "openHabit") {
            if (!pageLoaded) {
                pendingCommand = cmd
                return
            }
            val quoted = JSONObject.quote(cmd)
            webView.post {
                webView.evaluateJavascript(
                    "window.__focusAndroidCommand && window.__focusAndroidCommand($quoted);",
                    null
                )
            }
        }
    }

    private fun handleAuthCallbackUri(uri: Uri) {
        if (uri.host != "auth-callback") return
        val nonce = uri.getQueryParameter("nonce").orEmpty()
        val expected = pendingAuthNonce
        pendingAuthNonce = null
        val payload = JSONObject().apply {
            if (expected == null || nonce != expected) {
                put("ok", false)
                put("error", "invalid_nonce")
            } else {
                val idToken = uri.getQueryParameter("idToken").orEmpty()
                val accessToken = uri.getQueryParameter("accessToken").orEmpty()
                val err = uri.getQueryParameter("error").orEmpty()
                if (err.isNotEmpty()) {
                    put("ok", false)
                    put("error", err)
                } else if (idToken.isEmpty() && accessToken.isEmpty()) {
                    put("ok", false)
                    put("error", "missing_tokens")
                } else {
                    put("ok", true)
                    put("idToken", idToken)
                    put("accessToken", accessToken)
                }
            }
        }
        val jsonArg = payload.toString()
        webView.post {
            webView.evaluateJavascript(
                "window.__focusAndroidAuthResult && window.__focusAndroidAuthResult($jsonArg);",
                null
            )
        }
    }

    private fun syncLiveTimerService() {
        val left: Int
        val total: Int
        val running: Boolean
        val isBreak: Boolean
        val dirty: Boolean
        val title: String
        val liveOn: Boolean
        val showSec: Boolean
        val token: Long
        val endElapsed: Long
        synchronized(timerStateLock) {
            left = lastLeftSec
            total = max(lastTotalSec, left)
            running = lastRunning
            isBreak = lastBreak
            dirty = lastDirty
            title = lastTaskTitle
            liveOn = liveAlertsEnabled
            showSec = liveAlertShowSec
            token = lastAlertToken
            endElapsed = lastEndElapsedMs
        }
        val shouldShow = liveOn && (running || (dirty && left > 0))
        if (shouldShow) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted && running && !askedNotifForLive) {
                    askedNotifForLive = true
                    notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
            val intent = Intent(this, LiveTimerService::class.java).apply {
                action = LiveTimerService.ACTION_START_OR_UPDATE
                putExtra(LiveTimerService.EXTRA_LEFT_SEC, left)
                putExtra(LiveTimerService.EXTRA_TOTAL_SEC, total)
                putExtra(LiveTimerService.EXTRA_RUNNING, running)
                putExtra(LiveTimerService.EXTRA_BREAK, isBreak)
                putExtra(LiveTimerService.EXTRA_SHOW_SECONDS, showSec)
                putExtra(LiveTimerService.EXTRA_TASK_TITLE, title)
                putExtra(LiveTimerService.EXTRA_ALERT_TOKEN, token)
                putExtra(LiveTimerService.EXTRA_END_ELAPSED_MS, endElapsed)
            }
            try {
                ContextCompat.startForegroundService(this, intent)
            } catch (_: Exception) {
                // Ignore ForegroundServiceStartNotAllowedException when updated from background; AlarmManager still handles end alert
            }
        } else if (LiveTimerService.isActive) {
            val intent = Intent(this, LiveTimerService::class.java).apply {
                action = LiveTimerService.ACTION_STOP
            }
            try {
                startService(intent)
            } catch (_: Exception) {
            }
        }
    }

    private fun openAppLiveAlertsSettings(): Boolean {
        if (Build.VERSION.SDK_INT >= 36) {
            try {
                val intent = Intent("android.settings.APP_NOTIFICATION_PROMOTION_SETTINGS").apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                }
                startActivity(intent)
                return true
            } catch (_: Exception) {
            }
        }
        return try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
                }
            } else {
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))
            }
            startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun loadOfflineFallback(failedUrl: String) {
        val retryTarget = JSONObject.quote(BuildConfig.FOCUS_URL)
        val escapedUrl = failedUrl
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
        val html = """
            <!doctype html><html lang="vi"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <style>
              body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:system-ui,-apple-system,sans-serif;background:#f4f6fb;color:#131826}
              @media(prefers-color-scheme:dark){body{background:#151a26;color:#eef2fa}.card{background:#1b2130;border-color:rgba(255,255,255,.1)}}
              .card{max-width:360px;width:100%;background:#fff;border:1px solid #e8ecf4;border-radius:16px;padding:22px;text-align:center}
              h2{margin:0 0 8px;font-size:18px}
              p{margin:0 0 14px;font-size:13.5px;line-height:1.5;opacity:.82;word-break:break-word}
              button{border:0;border-radius:12px;padding:11px 20px;background:#4466f2;color:#fff;font-weight:700;font-size:14px}
            </style></head><body><div class="card">
              <h2>Không tải được Focus</h2>
              <p>Kiểm tra kết nối mạng trên điện thoại hoặc URL trong <code>android/config.json</code>.<br><small>$escapedUrl</small></p>
              <button type="button" onclick="location.href=$retryTarget">Thử tải lại</button>
            </div></body></html>
        """.trimIndent()
        webView.loadDataWithBaseURL(null, html, "text/html", "utf-8", null)
    }

    inner class FocusAndroidBridge {

        @JavascriptInterface
        fun updateTimer(leftSec: Int, running: Boolean, isBreak: Boolean) {
            val safeLeft = leftSec.coerceAtLeast(0)
            val fallbackTotal = if (!running && safeLeft > 0) safeLeft else max(lastTotalSec, safeLeft)
            updateLiveTimer(safeLeft, fallbackTotal, running, isBreak, running, lastTaskTitle, liveAlertsEnabled)
        }

        @JavascriptInterface
        fun updateTimerState(
            leftSec: Int,
            running: Boolean,
            isBreak: Boolean,
            dirty: Boolean,
            taskTitle: String,
            liveEnabled: Boolean
        ) {
            val safeLeft = leftSec.coerceAtLeast(0)
            val fallbackTotal = if (!running && !dirty && safeLeft > 0) safeLeft else max(lastTotalSec, safeLeft)
            updateLiveTimer(safeLeft, fallbackTotal, running, isBreak, dirty, taskTitle, liveEnabled)
        }

        @JavascriptInterface
        fun updateLiveTimer(
            leftSec: Int,
            totalSec: Int,
            running: Boolean,
            isBreak: Boolean,
            dirty: Boolean,
            taskTitle: String,
            liveEnabled: Boolean
        ) {
            val gen = bridgeGen.incrementAndGet()
            val safeLeft = leftSec.coerceAtLeast(0)
            val safeTotal = if (totalSec > 0) max(totalSec, safeLeft) else max(1, safeLeft)
            val safeTitle = taskTitle.trim().take(120)
            runOnUiThread {
                if (gen < bridgeGen.get()) return@runOnUiThread
                val liveChanged: Boolean
                synchronized(timerStateLock) {
                    lastLeftSec = safeLeft
                    lastTotalSec = safeTotal
                    lastRunning = running
                    lastBreak = isBreak
                    lastDirty = dirty
                    lastTaskTitle = safeTitle
                    liveChanged = liveAlertsEnabled != liveEnabled
                    if (liveChanged) {
                        liveAlertsEnabled = liveEnabled
                    }
                }
                if (liveChanged) {
                    getSharedPreferences("focus_prefs", MODE_PRIVATE)
                        .edit()
                        .putBoolean("live_alerts_enabled", liveEnabled)
                        .apply()
                }
                if (running && safeLeft > 0) {
                    // Preserve freshly posted focus/break completion alerts during auto-transition
                    TimerAlertReceiver.cancelAlertNotification(this@MainActivity, onlyIfOlderThanMs = 5000L)
                    val sched = TimerAlertReceiver.schedule(this@MainActivity, safeLeft, isBreak)
                    synchronized(timerStateLock) {
                        lastAlertToken = sched.token
                        lastEndElapsedMs = sched.endElapsedMs
                    }
                } else {
                    TimerAlertReceiver.cancel(this@MainActivity)
                    synchronized(timerStateLock) {
                        lastAlertToken = 0L
                        lastEndElapsedMs = 0L
                    }
                }
                syncLiveTimerService()
            }
        }

        @JavascriptInterface
        fun isLiveAlertsEnabled(): Boolean = liveAlertsEnabled

        @JavascriptInterface
        fun setLiveAlertsEnabled(enabled: Boolean): Boolean {
            liveAlertsEnabled = enabled
            getSharedPreferences("focus_prefs", MODE_PRIVATE)
                .edit()
                .putBoolean("live_alerts_enabled", enabled)
                .apply()
            runOnUiThread { syncLiveTimerService() }
            return true
        }

        @JavascriptInterface
        fun isLiveAlertShowSeconds(): Boolean = liveAlertShowSec

        @JavascriptInterface
        fun setLiveAlertShowSeconds(showSec: Boolean): Boolean {
            liveAlertShowSec = showSec
            getSharedPreferences("focus_prefs", MODE_PRIVATE)
                .edit()
                .putBoolean("live_alert_sec", showSec)
                .apply()
            runOnUiThread { syncLiveTimerService() }
            return true
        }

        @JavascriptInterface
        fun getLiveAlertsCapability(): String {
            return LiveTimerService.getLiveAlertsCapability(this@MainActivity)
        }

        @JavascriptInterface
        fun openLiveAlertsSettings(): Boolean {
            return try {
                runOnUiThread { openAppLiveAlertsSettings() }
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun hasNotificationPermission(): Boolean {
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
            } else {
                true
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission(): Boolean {
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = hasNotificationPermission()
                if (!granted) {
                    runOnUiThread { notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                }
                granted
            } else {
                true
            }
        }

        @JavascriptInterface
        fun scheduleHabitReminders(remindersJson: String): Boolean {
            return try {
                HabitReminderReceiver.scheduleAll(this@MainActivity, remindersJson)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun clearHabitReminders(): Boolean {
            return try {
                HabitReminderReceiver.cancelAll(this@MainActivity)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun showHabitNotification(title: String, body: String, tag: String, urgent: Boolean): Boolean {
            return try {
                HabitReminderReceiver.showNow(this@MainActivity, tag, title, body, urgent)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun signInWithGoogle(nonce: String): Boolean {
            pendingAuthNonce = nonce
            val base = BuildConfig.FOCUS_URL
            val target = Uri.parse(base).buildUpon()
                .appendQueryParameter("desktop_auth", "1")
                .appendQueryParameter("android", "1")
                .appendQueryParameter("nonce", nonce)
                .build()
            return try {
                runOnUiThread {
                    CustomTabsIntent.Builder().build().launchUrl(this@MainActivity, target)
                }
                true
            } catch (_: Exception) {
                pendingAuthNonce = null
                false
            }
        }

        @JavascriptInterface
        fun getAppVersion(): String = BuildConfig.VERSION_NAME
    }

    companion object {
        const val EXTRA_COMMAND = "focus_cmd"
    }
}
