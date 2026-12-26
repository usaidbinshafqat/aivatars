// Jetpack Compose. Copy dist/player.html to src/main/assets/player.html.
package dev.aivatars

import android.annotation.SuppressLint
import android.graphics.Color
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import org.json.JSONObject

@Composable
fun AvatarView(spec: String? = null, seed: Int? = null, state: String = "ready", modifier: Modifier = Modifier, onTap: () -> Unit = {}) {
    AndroidView(modifier = modifier, factory = { AvatarWebView(it) }, update = { it.onTap = onTap; it.show(spec, seed, state) }, onRelease = { it.destroy() })
}

@SuppressLint("SetJavaScriptEnabled")
class AvatarWebView(context: android.content.Context) : WebView(context) {
    var onTap: () -> Unit = {}
    private var loaded = false
    private var spec: String? = null; private var seed: Int? = null; private var state = "ready"
    private var sentSource: Any? = null; private var sentState: String? = null

    init {
        setBackgroundColor(Color.TRANSPARENT); isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
        settings.javaScriptEnabled = true
        addJavascriptInterface(object { @JavascriptInterface fun onMessage(m: String) { if (JSONObject(m).optString("type") == "tap") post { onTap() } } }, "AvatarHost")
        webViewClient = object : WebViewClient() { override fun onPageFinished(view: WebView, url: String) { loaded = true; flush() } }
        loadUrl("file:///android_asset/player.html")
    }
    fun show(spec: String?, seed: Int?, state: String) { this.spec = spec; this.seed = seed; this.state = state; flush() }
    private fun flush() {
        if (!loaded) return
        val source: Any? = spec ?: seed
        if (source != null && source != sentSource) { sentSource = source; evaluateJavascript(if (spec != null) "avatarHost.load(${JSONObject.quote(spec)})" else "avatarHost.seed($seed)", null) }
        if (state != sentState) { sentState = state; evaluateJavascript("avatarHost.setState(${JSONObject.quote(state)})", null) }
    }
}
