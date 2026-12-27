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

enum class GazeMode(val value: String) { CURSOR("cursor"), TYPING("typing") }

data class AvatarGaze(val x: Float, val y: Float, val mode: GazeMode = GazeMode.CURSOR, val head: Float = 1f) {
    companion object {
        fun cursor(x: Float, y: Float, head: Float = 1f) = AvatarGaze(x, y, GazeMode.CURSOR, head)
        fun typing(progress: Float, y: Float = -0.45f, span: Float = 0.85f, head: Float = 1f): AvatarGaze {
            val p = (if (progress.isFinite()) progress else 0f).coerceIn(0f, 1f)
            return AvatarGaze((p * 2f - 1f) * span, y, GazeMode.TYPING, head)
        }
        fun typing(x: Float, y: Float, head: Float = 1f) = AvatarGaze(x, y, GazeMode.TYPING, head)
    }
}

@Composable
fun AvatarView(spec: String? = null, seed: Int? = null, state: String = "ready", gaze: AvatarGaze? = null, modifier: Modifier = Modifier, onTap: () -> Unit = {}) {
    AndroidView(modifier = modifier, factory = { AvatarWebView(it) }, update = { it.onTap = onTap; it.show(spec, seed, state, gaze) }, onRelease = { it.destroy() })
}

@SuppressLint("SetJavaScriptEnabled")
class AvatarWebView(context: android.content.Context) : WebView(context) {
    var onTap: () -> Unit = {}
    private var loaded = false
    private var spec: String? = null; private var seed: Int? = null; private var state = "ready"; private var gaze: AvatarGaze? = null
    private var sentSource: Any? = null; private var sentState: String? = null; private var sentGaze: AvatarGaze? = null; private var hasSentGaze = false

    init {
        setBackgroundColor(Color.TRANSPARENT); isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
        settings.javaScriptEnabled = true
        addJavascriptInterface(object { @JavascriptInterface fun onMessage(m: String) { if (JSONObject(m).optString("type") == "tap") post { onTap() } } }, "AvatarHost")
        webViewClient = object : WebViewClient() { override fun onPageFinished(view: WebView, url: String) { loaded = true; flush() } }
        loadUrl("file:///android_asset/player.html")
    }
    fun show(spec: String?, seed: Int?, state: String, gaze: AvatarGaze? = null) { this.spec = spec; this.seed = seed; this.state = state; this.gaze = gaze; flush() }
    fun setGaze(gaze: AvatarGaze?) { this.gaze = gaze; flush() }
    private fun flush() {
        if (!loaded) return
        val source: Any? = spec ?: seed
        if (source != null && source != sentSource) { sentSource = source; evaluateJavascript(if (spec != null) "avatarHost.load(${JSONObject.quote(spec)})" else "avatarHost.seed($seed)", null) }
        if (state != sentState) { sentState = state; evaluateJavascript("avatarHost.setState(${JSONObject.quote(state)})", null) }
        if (gaze != sentGaze || (gaze != null && !hasSentGaze)) {
            sentGaze = gaze; hasSentGaze = true
            val g = gaze
            val js = if (g != null) {
                val x = if (g.x.isFinite()) g.x else 0f; val y = if (g.y.isFinite()) g.y else 0f; val h = if (g.head.isFinite()) g.head else 1f
                "avatarHost.look($x, $y, {mode:${JSONObject.quote(g.mode.value)}, head:$h})"
            } else "avatarHost.look(null)"
            evaluateJavascript(js, null)
        }
    }
}
