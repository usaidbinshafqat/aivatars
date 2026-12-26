// iOS 15+, macOS 12+. Add dist/player.html to the target's resources.
import SwiftUI
import WebKit

public struct AvatarView {
    public enum Source: Equatable { case spec(String), seed(Int) }
    let source: Source
    let state: String
    var onTap: () -> Void = {}

    public init(spec json: String, state: String = "ready", onTap: @escaping () -> Void = {}) { source = .spec(json); self.state = state; self.onTap = onTap }
    public init(seed: Int, state: String = "ready", onTap: @escaping () -> Void = {}) { source = .seed(seed); self.state = state; self.onTap = onTap }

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
    func sync(_ c: Coordinator) { c.onTap = onTap; c.apply(source, state) }

    public final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
        weak var web: WKWebView?
        var onTap: () -> Void = {}
        private var loaded = false, source: Source?, state = "ready", sentSource: Source?, sentState: String?

        func apply(_ source: Source, _ state: String) { self.source = source; self.state = state; flush() }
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
