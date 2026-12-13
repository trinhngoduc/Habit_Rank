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
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var lastLeftSec: Int = 25 * 60
    private var lastRunning: Boolean = false
    private var lastBreak: Boolean = false
    private var lastDirty: Boolean = false
    private var lastTaskTitle: String = ""
    private var liveAlertsEnabled: Boolean = true
    private var pendingOverlayOpen: Boolean = false
    private var askedNotifForLive: Boolean = false
    private var pendingAuthNonce: String? = null

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (pendingOverlayOpen && canDrawOverlays()) {
            pendingOverlayOpen = false
            startOverlayService()
        }
        if (granted && liveAlertsEnabled && (lastRunning || (lastDirty && lastLeftSec > 0))) {
            syncLiveTimerService()
        }
    }

    private val overlayStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == FloatingTimerService.ACTION_STATE_CHANGED) {
                val isOpen = intent.getBooleanExtra(FloatingTimerService.EXTRA_IS_OPEN, false)
                notifyJsOverlayState(isOpen)
            }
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

        val root = FrameLayout(this).apply {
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
        root.addView(webView)
        setContentView(root)

        applySystemBarAppearance()
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        liveAlertsEnabled = getSharedPreferences("focus_prefs", MODE_PRIVATE)
            .getBoolean("live_alerts_enabled", true)

        configureWebView()
        TimerAlertReceiver.ensureAlertChannel(this)

        ContextCompat.registerReceiver(
            this,
            overlayStateReceiver,
            IntentFilter(FloatingTimerService.ACTION_STATE_CHANGED),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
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

    override fun onResume() {
        super.onResume()
        if (pendingOverlayOpen && canDrawOverlays()) {
            pendingOverlayOpen = false
            startOverlayService()
        }
        notifyJsOverlayState(FloatingTimerService.isOverlayActive)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applySystemBarAppearance()
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(overlayStateReceiver)
        } catch (_: IllegalArgumentException) {
        }
        try {
            unregisterReceiver(timerCommandReceiver)
        } catch (_: IllegalArgumentException) {
        }
        super.onDestroy()
    }

    private fun applySystemBarAppearance() {
        val nightMask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        val isDark = nightMask == Configuration.UI_MODE_NIGHT_YES
        WindowCompat.getInsetsController(window, window.decorView)?.apply {
            isAppearanceLightStatusBars = !isDark
            isAppearanceLightNavigationBars = !isDark
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            @Suppress("DEPRECATION")
            run {
                window.statusBarColor = if (isDark) 0xFF151A26.toInt() else 0xFFFFFFFF.toInt()
                window.navigationBarColor = if (isDark) 0xFF151A26.toInt() else 0xFFFFFFFF.toInt()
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
                injectBridgeShim()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                injectBridgeShim()
                notifyJsOverlayState(FloatingTimerService.isOverlayActive)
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
                openFloatingTimer: function(){ return !!n.openFloatingTimer(); },
                closeFloatingTimer: function(){ return !!n.closeFloatingTimer(); },
                isFloatingTimerOpen: function(){ return !!n.isFloatingTimerOpen(); },
                updateTimer: function(l, r, b){ n.updateTimer(Number(l)||0, !!r, !!b); },
                updateTimerState: function(l, r, b, dirty, taskTitle, liveAlert){ n.updateTimerState(Number(l)||0, !!r, !!b, !!dirty, String(taskTitle||''), liveAlert !== false); },
                isLiveAlertsEnabled: function(){ return !!n.isLiveAlertsEnabled(); },
                setLiveAlertsEnabled: function(v){ return !!n.setLiveAlertsEnabled(!!v); },
                getLiveAlertsCapability: function(){ return String(n.getLiveAlertsCapability()||'notif_only'); },
                openLiveAlertsSettings: function(){ return !!n.openLiveAlertsSettings(); },
                signInWithGoogle: function(nonce){ return !!n.signInWithGoogle(String(nonce||'')); },
                getAppVersion: function(){ return String(n.getAppVersion()||''); }
              };
            })();
        """.trimIndent()
        webView.evaluateJavascript(shim, null)
    }

    private fun notifyJsOverlayState(isOpen: Boolean) {
        webView.post {
            webView.evaluateJavascript(
                "window.__focusAndroidOverlayState && window.__focusAndroidOverlayState(${if (isOpen) "true" else "false"});",
                null
            )
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        val data = intent?.data
        if (data != null && data.scheme == "focusapp") {
            handleAuthCallbackUri(data)
            return
        }
        val cmd = intent?.getStringExtra(EXTRA_COMMAND)
        if (cmd == "openPomo") {
            webView.post {
                webView.evaluateJavascript(
                    "window.__focusAndroidCommand && window.__focusAndroidCommand('openPomo');",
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

    private fun canDrawOverlays(): Boolean {
        return Settings.canDrawOverlays(this)
    }

    private fun requestOverlayPermission() {
        pendingOverlayOpen = true
        runOnUiThread {
            Toast.makeText(
                this,
                getString(R.string.overlay_permission_toast),
                Toast.LENGTH_LONG
            ).show()
        }
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName")
        )
        startActivity(intent)
    }

    private fun startOverlayService() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                pendingOverlayOpen = true
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                // Even if notifications are declined, Android still allows starting the overlay foreground service on many ROMs,
                // so start directly after triggering prompt rather than blocking the clock.
            }
        }

        val intent = Intent(this, FloatingTimerService::class.java).apply {
            action = FloatingTimerService.ACTION_START_OR_UPDATE
            putExtra(FloatingTimerService.EXTRA_LEFT_SEC, lastLeftSec)
            putExtra(FloatingTimerService.EXTRA_RUNNING, lastRunning)
            putExtra(FloatingTimerService.EXTRA_BREAK, lastBreak)
        }
        ContextCompat.startForegroundService(this, intent)
        notifyJsOverlayState(true)
    }

    private fun stopOverlayService() {
        val intent = Intent(this, FloatingTimerService::class.java).apply {
            action = FloatingTimerService.ACTION_STOP
        }
        startService(intent)
        notifyJsOverlayState(false)
    }

    private fun syncLiveTimerService() {
        val shouldShow = liveAlertsEnabled && (lastRunning || (lastDirty && lastLeftSec > 0))
        if (shouldShow) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                val granted = ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted && lastRunning && !askedNotifForLive) {
                    askedNotifForLive = true
                    notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                }
            }
            val intent = Intent(this, LiveTimerService::class.java).apply {
                action = LiveTimerService.ACTION_START_OR_UPDATE
                putExtra(LiveTimerService.EXTRA_LEFT_SEC, lastLeftSec)
                putExtra(LiveTimerService.EXTRA_RUNNING, lastRunning)
                putExtra(LiveTimerService.EXTRA_BREAK, lastBreak)
                putExtra(LiveTimerService.EXTRA_TASK_TITLE, lastTaskTitle)
            }
            ContextCompat.startForegroundService(this, intent)
        } else if (LiveTimerService.isActive) {
            val intent = Intent(this, LiveTimerService::class.java).apply {
                action = LiveTimerService.ACTION_STOP
            }
            startService(intent)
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
        fun openFloatingTimer(): Boolean {
            if (!canDrawOverlays()) {
                requestOverlayPermission()
                return false
            }
            runOnUiThread { startOverlayService() }
            return true
        }

        @JavascriptInterface
        fun closeFloatingTimer(): Boolean {
            pendingOverlayOpen = false
            runOnUiThread { stopOverlayService() }
            return true
        }

        @JavascriptInterface
        fun isFloatingTimerOpen(): Boolean {
            return FloatingTimerService.isOverlayActive
        }

        @JavascriptInterface
        fun updateTimer(leftSec: Int, running: Boolean, isBreak: Boolean) {
            updateTimerState(leftSec, running, isBreak, running, lastTaskTitle, liveAlertsEnabled)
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
            lastLeftSec = leftSec.coerceAtLeast(0)
            lastRunning = running
            lastBreak = isBreak
            lastDirty = dirty
            lastTaskTitle = taskTitle.trim().take(120)
            if (liveAlertsEnabled != liveEnabled) {
                liveAlertsEnabled = liveEnabled
                getSharedPreferences("focus_prefs", MODE_PRIVATE)
                    .edit()
                    .putBoolean("live_alerts_enabled", liveEnabled)
                    .apply()
            }
            if (lastRunning && lastLeftSec > 0) {
                TimerAlertReceiver.cancelAlertNotification(this@MainActivity)
                TimerAlertReceiver.schedule(this@MainActivity, lastLeftSec, lastBreak)
            } else {
                TimerAlertReceiver.cancel(this@MainActivity)
            }
            runOnUiThread {
                if (FloatingTimerService.isOverlayActive) {
                    val intent = Intent(this@MainActivity, FloatingTimerService::class.java).apply {
                        action = FloatingTimerService.ACTION_START_OR_UPDATE
                        putExtra(FloatingTimerService.EXTRA_LEFT_SEC, lastLeftSec)
                        putExtra(FloatingTimerService.EXTRA_RUNNING, lastRunning)
                        putExtra(FloatingTimerService.EXTRA_BREAK, lastBreak)
                    }
                    startService(intent)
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
