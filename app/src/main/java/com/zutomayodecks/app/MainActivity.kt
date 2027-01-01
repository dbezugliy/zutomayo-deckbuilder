package com.zutomayodecks.app

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.AtomicFile
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import java.io.File
import kotlin.math.roundToInt

private const val HOST = "appassets.androidplatform.net"

/** Shows the bundled screens from assets/web. Every card is inside the app; only a match against a friend goes online. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    @Volatile private var top = 0
    @Volatile private var bottom = 0

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        run { window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT }

        val assets = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web = WebView(this).apply {
            setBackgroundColor(Color.rgb(0x17, 0x14, 0x1F))
            overScrollMode = WebView.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mediaPlaybackRequiresUserGesture = false
            settings.textZoom = 100
            settings.minimumFontSize = 1 // Or anything under 8 is drawn bigger than asked and runs over its edges.
            settings.minimumLogicalFontSize = 1
            webViewClient = object : WebViewClientCompat() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = assets.shouldInterceptRequest(request.url)
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST
                // Android may reclaim the page's memory in the background. Start it again; decks and the match are saved.
                override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean { recreate(); return true }
            }
            addJavascriptInterface(Bridge(), "Native")
        }
        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        val root = FrameLayout(this).apply { setBackgroundColor(Color.rgb(0x17, 0x14, 0x1F)); addView(web, MATCH_PARENT, MATCH_PARENT) }
        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            val keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom
            val d = resources.displayMetrics.density
            top = (bars.top / d).roundToInt()
            bottom = if (keyboard > 0) 0 else (bars.bottom / d).roundToInt()
            v.setPadding(0, 0, 0, keyboard)
            web.evaluateJavascript("window.setInsets && setInsets($top, $bottom)", null)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript("!!(window.goBack && goBack())") { handled -> if (handled != "true") moveTaskToBack(true) }
        }
        web.loadUrl("https://$HOST/assets/web/index.html")
    }

    override fun onPause() { web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { (web.parent as? FrameLayout)?.removeView(web); web.destroy(); super.onDestroy() }

    /** What the page may ask of the phone. Called from the page's own thread. */
    inner class Bridge {
        private val file = AtomicFile(File(filesDir, "decks.json"))

        @JavascriptInterface fun load(): String = synchronized(file) { runCatching { String(file.readFully()) }.getOrDefault("null") }

        // AtomicFile keeps the previous version if the phone dies halfway through writing.
        @JavascriptInterface fun save(text: String) = synchronized(file) {
            val out = file.startWrite()
            try { out.write(text.toByteArray()); file.finishWrite(out) } catch (e: Exception) { file.failWrite(out); throw e }
        }

        @JavascriptInterface fun buzz(ms: Int) {
            getSystemService(Vibrator::class.java)?.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 200).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
        }

        @JavascriptInterface fun copy(text: String) = runOnUiThread {
            getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("ZTMY", text))
        }

        /** Offers a text, such as a replay, to other apps. */
        @JavascriptInterface fun share(text: String) = runOnUiThread {
            startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
        }

        /** Light icons on the night look, dark ones on the day look. */
        @JavascriptInterface fun day(on: Boolean) = runOnUiThread {
            WindowCompat.getInsetsController(window, window.decorView).run { isAppearanceLightStatusBars = on; isAppearanceLightNavigationBars = on }
        }

        /** Keeps the screen on during a match. */
        @JavascriptInterface fun awake(on: Boolean) = runOnUiThread { window.run { if (on) addFlags(FLAG_KEEP_SCREEN_ON) else clearFlags(FLAG_KEEP_SCREEN_ON) } }

        @JavascriptInterface fun top() = top
        @JavascriptInterface fun bottom() = bottom
    }
}
