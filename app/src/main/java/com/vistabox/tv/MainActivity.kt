package com.vistabox.tv

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var virtualCursorActive = false

    @Volatile
    private var inputFocused = false

    inner class TvBridge {
        @JavascriptInterface
        fun setInputFocused(focused: Boolean) {
            inputFocused = focused
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        setContentView(R.layout.activity_main)
        enableImmersiveTvMode()

        webView = findViewById(R.id.tv_webview)
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        settings.userAgentString = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        webView.addJavascriptInterface(TvBridge(), "VistaBoxBridge")

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri: Uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""
                val path = uri.path?.lowercase() ?: ""
                if (scheme == "intent" || scheme == "instagram" || scheme == "fb") {
                    return true
                }
                // Bloquea navegación a Mensajes / Direct
                if (path.startsWith("/direct")) {
                    return true
                }
                if (host.contains("instagram.com") || host.contains("facebook.com") || host.contains("fbcdn.net")) {
                    return false
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                injectTvAssets()
                CookieManager.getInstance().flush()
            }
        }

        if (savedInstanceState == null) {
            webView.loadUrl("https://www.instagram.com/reels/")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    @Suppress("DEPRECATION")
    private fun enableImmersiveTvMode() {
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            )
    }

    private fun injectTvAssets() {
        val css = assets.open("tv_layout.css").bufferedReader().use { it.readText() }
        val cssBase64 = Base64.encodeToString(css.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
        val cssLoader = """
            (function() {
              if (document.getElementById('vistabox-tv-css')) return;
              var style = document.createElement('style');
              style.id = 'vistabox-tv-css';
              style.textContent = decodeURIComponent(escape(window.atob('$cssBase64')));
              document.head.appendChild(style);
            })();
        """.trimIndent()
        webView.evaluateJavascript(cssLoader, null)

        val js = assets.open("tv_inject.js").bufferedReader().use { it.readText() }
        webView.evaluateJavascript(js, null)
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action != KeyEvent.ACTION_DOWN) {
            return super.dispatchKeyEvent(event)
        }

        if (inputFocused && event.keyCode != KeyEvent.KEYCODE_BACK && event.keyCode != KeyEvent.KEYCODE_MENU) {
            return super.dispatchKeyEvent(event)
        }

        val command = when (event.keyCode) {
            KeyEvent.KEYCODE_DPAD_UP -> "UP"
            KeyEvent.KEYCODE_DPAD_DOWN -> "DOWN"
            KeyEvent.KEYCODE_DPAD_LEFT -> "LEFT"
            KeyEvent.KEYCODE_DPAD_RIGHT -> "RIGHT"
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> "OK"
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> "PLAY_PAUSE"
            KeyEvent.KEYCODE_VOLUME_MUTE -> "MUTE"
            KeyEvent.KEYCODE_MENU, KeyEvent.KEYCODE_CAPTIONS -> {
                virtualCursorActive = !virtualCursorActive
                "CURSOR_TOGGLE"
            }
            KeyEvent.KEYCODE_BACK -> {
                if (webView.canGoBack()) {
                    webView.goBack()
                    return true
                }
                return super.dispatchKeyEvent(event)
            }
            else -> null
        }

        if (command != null) {
            webView.evaluateJavascript(
                "window.__VISTABOX_KEY__ && window.__VISTABOX_KEY__('$command');",
                null
            )
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        enableImmersiveTvMode()
        webView.onResume()
    }
}
