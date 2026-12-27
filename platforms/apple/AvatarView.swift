// iOS 15+, macOS 12+. Add dist/player.html to the target's resources.
import SwiftUI
import WebKit

public struct AvatarView {
    public enum Source: Equatable { case spec(String), seed(Int) }
    public struct Gaze: Equatable {
        public enum Mode: String, Equatable { case cursor, typing }
        public var x: Double
        public var y: Double
        public var mode: Mode
        public var head: Double

        public init(x: Double, y: Double, mode: Mode = .cursor, head: Double = 1) {
            self.x = x; self.y = y; self.mode = mode; self.head = head
        }
        public static func cursor(x: Double, y: Double, head: Double = 1) -> Gaze {
            Gaze(x: x, y: y, mode: .cursor, head: head)
        }
        public static func typing(_ progress: Double, y: Double = -0.45, span: Double = 0.85, head: Double = 1) -> Gaze {
            let p = min(max(progress.isFinite ? progress : 0, 0), 1)
            return Gaze(x: (p * 2 - 1) * span, y: y, mode: .typing, head: head)
        }
        public static func typing(x: Double, y: Double, head: Double = 1) -> Gaze {
            Gaze(x: x, y: y, mode: .typing, head: head)
        }
    }

    let source: Source
    let state: String
    let gaze: Gaze?
    var onTap: () -> Void = {}

    public init(spec json: String, state: String = "ready", gaze: Gaze? = nil, onTap: @escaping () -> Void = {}) { source = .spec(json); self.state = state; self.gaze = gaze; self.onTap = onTap }
    public init(seed: Int, state: String = "ready", gaze: Gaze? = nil, onTap: @escaping () -> Void = {}) { source = .seed(seed); self.state = state; self.gaze = gaze; self.onTap = onTap }

    public func makeCoordinator() -> Coordinator { Coordinator() }

    func makeWebView(_ c: Coordinator) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(WeakHandler(c), name: "avatar")
        let web = WKWebView(frame: .zero, configuration: config)
        #if os(iOS)
        web.isOpaque = false; web.backgroundColor = .clear; web.scrollView.isScrollEnabled = false
        #else
        web.setValue(false, forKey: "drawsBackground")
        #endif
        web.navigationDelegate = c
        c.web = web
        if let url = Bundle.main.url(forResource: "player", withExtension: "html") { web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent()) }
        return web
    }
    func sync(_ c: Coordinator) { c.onTap = onTap; c.apply(source, state, gaze) }

    public final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        weak var web: WKWebView?
        var onTap: () -> Void = {}
        private var loaded = false, source: Source?, state = "ready", gaze: Gaze?
        private var sentSource: Source?, sentState: String?, sentGaze: Gaze?, hasSentGaze = false

        func apply(_ source: Source, _ state: String, _ gaze: Gaze?) { self.source = source; self.state = state; self.gaze = gaze; flush() }
        public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loaded = true; flush() }
        public func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
            if let text = m.body as? String, text.contains("\"type\":\"tap\"") { onTap() }
        }
        private func flush() {
            guard loaded, let web, let source else { return }
            if source != sentSource {
                sentSource = source
                switch source {
                case .spec(let json): web.evaluateJavaScript("avatarHost.load(\(Self.quote(json)))")
                case .seed(let n): web.evaluateJavaScript("avatarHost.seed(\(n))")
                }
            }
            if state != sentState { sentState = state; web.evaluateJavaScript("avatarHost.setState(\(Self.quote(state)))") }
            if gaze != sentGaze || (gaze != nil && !hasSentGaze) {
                sentGaze = gaze; hasSentGaze = true
                if let g = gaze {
                    let x = g.x.isFinite ? g.x : 0, y = g.y.isFinite ? g.y : 0, h = g.head.isFinite ? g.head : 1
                    web.evaluateJavaScript("avatarHost.look(\(x), \(y), {mode:\(Self.quote(g.mode.rawValue)), head:\(h)})")
                } else {
                    web.evaluateJavaScript("avatarHost.look(null)")
                }
            }
        }
        // JSON-encodes a string so that it is a safe JavaScript literal
        private static func quote(_ s: String) -> String { String(data: try! JSONEncoder().encode(s), encoding: .utf8)! }
    }
    private final class WeakHandler: NSObject, WKScriptMessageHandler {
        weak var target: Coordinator?
        init(_ t: Coordinator) { target = t }
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
    }
}

#if os(iOS)
extension AvatarView: UIViewRepresentable {
    public func makeUIView(context: Context) -> WKWebView { makeWebView(context.coordinator) }
    public func updateUIView(_ v: WKWebView, context: Context) { sync(context.coordinator) }
}
#else
extension AvatarView: NSViewRepresentable {
    public func makeNSView(context: Context) -> WKWebView { makeWebView(context.coordinator) }
    public func updateNSView(_ v: WKWebView, context: Context) { sync(context.coordinator) }
}
#endif
