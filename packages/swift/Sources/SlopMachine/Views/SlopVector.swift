import Foundation
import SwiftUI

#if canImport(WebKit)
import WebKit
#endif

/// Default constants for `SlopVector`.
public enum SlopVectorDefaults {
    /// Default accessibility label for vector graphics rendered by `SlopVector`.
    public static let defaultAlt = "Vector graphic produced by Slop Machine (slopmachine.dev)"
}

/// Strips unsafe SVG content (scripts, `foreignObject`, event handlers, `javascript:` links,
/// and link/style-mutating SMIL elements) and configures `viewBox` / `preserveAspectRatio`
/// so layered SVGs with external `<image href="https://...">` raster layers render cleanly inline
/// inside a JavaScript-disabled `WKWebView`.
internal func sanitizeSvgMarkupForWebView(_ rawSvg: String, contentMode: ContentMode) -> String? {
    let trimmed = rawSvg.trimmingCharacters(in: .whitespacesAndNewlines)
    guard let startRange = trimmed.range(of: "<svg", options: .caseInsensitive),
          let endRange = trimmed.range(of: "</svg>", options: [.caseInsensitive, .backwards]),
          startRange.lowerBound < endRange.upperBound
    else {
        return nil
    }

    var svg = String(trimmed[startRange.lowerBound..<endRange.upperBound])

    let stripPatterns: [String] = [
        #"<script\b[^>]*>[\s\S]*?</script>"#,
        #"<script\b[^>]*/>"#,
        #"<foreignObject\b[^>]*>[\s\S]*?</foreignObject>"#,
        #"<foreignObject\b[^>]*/>"#,
        #"<iframe\b[^>]*>[\s\S]*?</iframe>"#,
        #"<object\b[^>]*>[\s\S]*?</object>"#,
        #"<embed\b[^>]*>"#,
        #"<(?:set|animate|animateTransform|animateMotion)\b[^>]*?\battributeName\s*=\s*["']?\s*(?:(?:xlink:)?href|on[a-zA-Z]+|style)\b[^>]*?(?:/>|>[\s\S]*?</(?:set|animate|animateTransform|animateMotion)>)"#,
        #"\son[a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)"#,
        #"\s(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text/html|data\s*:\s*image/svg\+xml)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text/html|data\s*:\s*image/svg\+xml)[^']*')"#,
    ]

    for pattern in stripPatterns {
        if let regex = try? NSRegularExpression(pattern: pattern, options: [.caseInsensitive]) {
            let range = NSRange(svg.startIndex..., in: svg)
            svg = regex.stringByReplacingMatches(in: svg, options: [], range: range, withTemplate: "")
        }
    }

    guard let openTagRegex = try? NSRegularExpression(pattern: #"<svg\b([^>]*)>"#, options: [.caseInsensitive]),
          let openMatch = openTagRegex.firstMatch(in: svg, options: [], range: NSRange(svg.startIndex..., in: svg)),
          let attrsRange = Range(openMatch.range(at: 1), in: svg),
          let fullTagRange = Range(openMatch.range(at: 0), in: svg)
    else {
        return nil
    }

    var attrs = String(svg[attrsRange])
    if attrs.range(of: #"\bviewBox\s*="#, options: [.regularExpression, .caseInsensitive]) == nil {
        let w = extractNumericSvgDimension(from: attrs, attribute: "width")
        let h = extractNumericSvgDimension(from: attrs, attribute: "height")
        if let w, let h {
            attrs += " viewBox=\"0 0 \(w) \(h)\""
        }
    }

    let preserveAspectRatio = contentMode == .fill ? "xMidYMid slice" : "xMidYMid meet"
    for attr in ["preserveAspectRatio", "width", "height"] {
        if let attrRegex = try? NSRegularExpression(
            pattern: "\\s\(attr)\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>]+)",
            options: [.caseInsensitive]
        ) {
            let range = NSRange(attrs.startIndex..., in: attrs)
            attrs = attrRegex.stringByReplacingMatches(in: attrs, options: [], range: range, withTemplate: "")
        }
    }
    attrs += " preserveAspectRatio=\"\(preserveAspectRatio)\" width=\"100%\" height=\"100%\""
    svg.replaceSubrange(fullTagRange, with: "<svg\(attrs)>")
    return svg
}

private func extractNumericSvgDimension(from attrs: String, attribute: String) -> String? {
    guard let regex = try? NSRegularExpression(
        pattern: "\\b\(attribute)\\s*=\\s*[\"']\\s*([\\d.]+)(?:px)?\\s*[\"']",
        options: [.caseInsensitive]
    ),
        let match = regex.firstMatch(in: attrs, options: [], range: NSRange(attrs.startIndex..., in: attrs)),
        let valueRange = Range(match.range(at: 1), in: attrs)
    else {
        return nil
    }
    let raw = String(attrs[valueRange])
    guard let num = Double(raw), num > 0 else { return nil }
    return raw
}

/// Builds the HTML document loaded into `WKWebView` by `SlopVector`.
///
/// Prefers sanitized inline `<svg>` markup so externalized Cloud Storage `<image href="https://...">`
/// raster layers render natively instead of being blocked inside `<img src="data:image/svg+xml;...">`.
internal func buildSandboxedVectorHtml(data: Data, contentMode: ContentMode) -> String {
    let objectFit = contentMode == .fill ? "cover" : "contain"
    let bodyContent: String
    if let utf8 = String(data: data, encoding: .utf8),
       let inlineSvg = sanitizeSvgMarkupForWebView(utf8, contentMode: contentMode)
    {
        bodyContent = inlineSvg
    } else {
        let base64 = data.base64EncodedString()
        bodyContent = "<img src=\"data:image/svg+xml;base64,\(base64)\" alt=\"\" />"
    }

    return """
    <!DOCTYPE html>
    <html>
    <head>
    <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: transparent;
        overflow: hidden;
      }
      img, svg {
        width: 100%;
        height: 100%;
        display: block;
      }
      img {
        object-fit: \(objectFit);
      }
    </style>
    </head>
    <body>
      \(bodyContent)
    </body>
    </html>
    """
}

#if canImport(WebKit)
private func makeSandboxedSvgHtml(data: Data, contentMode: ContentMode) -> String {
    buildSandboxedVectorHtml(data: data, contentMode: contentMode)
}

@MainActor
private func makeSandboxedSvgConfiguration() -> WKWebViewConfiguration {
    let config = WKWebViewConfiguration()
    let preferences = WKWebpagePreferences()
    preferences.allowsContentJavaScript = false
    config.defaultWebpagePreferences = preferences
    return config
}

#if canImport(UIKit)
import UIKit

@MainActor
private struct SlopSvgWebView: UIViewRepresentable {
    let svgData: Data
    let contentMode: ContentMode

    final class Coordinator {
        var lastLoadedData: Data?
        var lastContentMode: ContentMode?
    }

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let webView = WKWebView(frame: .zero, configuration: makeSandboxedSvgConfiguration())
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.underPageBackgroundColor = .clear
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.backgroundColor = .clear
        webView.isUserInteractionEnabled = false
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        if context.coordinator.lastLoadedData != svgData || context.coordinator.lastContentMode != contentMode {
            context.coordinator.lastLoadedData = svgData
            context.coordinator.lastContentMode = contentMode
            uiView.loadHTMLString(
                makeSandboxedSvgHtml(data: svgData, contentMode: contentMode),
                baseURL: URL(string: defaultSlopMachineWebBaseURL)
            )
        }
    }
}
#elseif canImport(AppKit)
import AppKit

@MainActor
private struct SlopSvgWebView: NSViewRepresentable {
    let svgData: Data
    let contentMode: ContentMode

    final class Coordinator {
        var lastLoadedData: Data?
        var lastContentMode: ContentMode?
    }

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeNSView(context: Context) -> WKWebView {
        let webView = NonInteractiveWKWebView(frame: .zero, configuration: makeSandboxedSvgConfiguration())
        webView.underPageBackgroundColor = .clear
        webView.allowsMagnification = false
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {
        if context.coordinator.lastLoadedData != svgData || context.coordinator.lastContentMode != contentMode {
            context.coordinator.lastLoadedData = svgData
            context.coordinator.lastContentMode = contentMode
            nsView.loadHTMLString(
                makeSandboxedSvgHtml(data: svgData, contentMode: contentMode),
                baseURL: URL(string: defaultSlopMachineWebBaseURL)
            )
        }
    }

    private final class NonInteractiveWKWebView: WKWebView {
        override func hitTest(_ point: NSPoint) -> NSView? {
            nil
        }
    }
}
#endif
#endif

/// Renders a static SVG vector or animated SVG graphic from Slop Machine with automatic aspect ratio
/// reservation, animated shimmer loading state, and structured API error reporting.
///
/// Supports both pre-templated Buckets (`bucketId`, routed to `renderVector`) and multi-step Pipelines
/// (`pipelineId` + `prompt`).
///
/// - Note: On iOS, macOS, and visionOS, SVGs (including CSS and SMIL animations) render inside a
///   sandboxed, non-interactive `WKWebView` with JavaScript disabled. On tvOS (where `WebKit` is
///   unavailable), `SlopVector` falls back to `UIImage(data:)`, which does not decode raw `.svg` files.
///
/// ```swift
/// // Bucket mode
/// SlopVector(
///     bucketId: "my-vector-bucket",
///     variables: ["mascot": "owl"]
/// )
///
/// // Pipeline mode with custom loader and error fallback
/// SlopVector(
///     pipelineId: "pipe_live_abc123",
///     prompt: "Looping idle bounce animation for an owl mascot",
///     duration: 4
/// ) {
///     ProgressView("Generating vector...")
/// } errorFallback: { error in
///     Text("Failed: \(error.message)")
/// }
/// ```
///
/// @version 1.5.1
public struct SlopVector<LoaderView: View, FailureView: View>: View {
    public let options: SlopVectorOptions
    public let alt: String
    public let contentMode: ContentMode
    public let onGenerationError: (@Sendable (SlopMachineError) -> Void)?
    private let loaderBuilder: () -> LoaderView
    private let errorFallbackBuilder: (SlopMachineError) -> FailureView

    @State private var debouncedUrlString: String
    @State private var loadedData: Data?
    @State private var fallbackImage: Image?
    @State private var isLoading: Bool = true
    @State private var error: SlopMachineError?
    // Identifies the load whose errors may still be applied; a newer load replaces it.
    @State private var activeLoadId: UUID?

    /// Creates a `SlopVector` with custom `@ViewBuilder` loader and error fallback views.
    public init(
        options: SlopVectorOptions,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder loader: @escaping () -> LoaderView,
        @ViewBuilder errorFallback: @escaping (SlopMachineError) -> FailureView
    ) {
        self.options = options
        self.alt = alt
        self.contentMode = contentMode
        self.onGenerationError = onGenerationError
        self.loaderBuilder = loader
        self.errorFallbackBuilder = errorFallback
        self._debouncedUrlString = State(initialValue: buildVectorUrlString(options))
    }

    /// Creates a `SlopVector` using direct parameters with custom `@ViewBuilder` loader and error fallback views.
    public init(
        bucketId: String? = nil,
        pipelineId: String? = nil,
        siloId: String? = nil,
        prompt: String? = nil,
        metadata: SlopMetadata? = nil,
        version: Int? = nil,
        resultId: String? = nil,
        aspectRatio: ImageAspectRatio? = nil,
        duration: Int? = nil,
        model: String? = nil,
        variables: SlopVariables? = nil,
        baseUrl: String? = nil,
        original: Bool? = nil,
        attachments: [String]? = nil,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder loader: @escaping () -> LoaderView,
        @ViewBuilder errorFallback: @escaping (SlopMachineError) -> FailureView
    ) {
        self.init(
            options: SlopVectorOptions(
                bucketId: bucketId,
                pipelineId: pipelineId,
                siloId: siloId,
                prompt: prompt,
                metadata: metadata,
                version: version,
                resultId: resultId,
                aspectRatio: aspectRatio,
                duration: duration,
                model: model,
                variables: variables,
                baseUrl: baseUrl,
                original: original,
                attachments: attachments
            ),
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            loader: loader,
            errorFallback: errorFallback
        )
    }

    private var rawUrlString: String {
        buildVectorUrlString(options)
    }

    public var body: some View {
        ZStack {
            Color.clear

            if error == nil && !isLoading {
                #if canImport(WebKit)
                if let loadedData {
                    SlopSvgWebView(svgData: loadedData, contentMode: contentMode)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .clipped()
                        .opacity(isLoading ? 0 : 1)
                        .animation(.easeInOut(duration: 0.5), value: isLoading)
                        .accessibilityLabel(Text(alt))
                        .accessibilityHidden(alt.isEmpty)
                }
                #else
                if let fallbackImage {
                    fallbackImage
                        .resizable()
                        .aspectRatio(contentMode: contentMode)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                        .clipped()
                        .opacity(isLoading ? 0 : 1)
                        .animation(.easeInOut(duration: 0.5), value: isLoading)
                        .accessibilityLabel(Text(alt))
                        .accessibilityHidden(alt.isEmpty)
                }
                #endif
            }

            if isLoading && error == nil {
                loaderBuilder()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .transition(.opacity.animation(.easeInOut(duration: 0.3)))
            }

            if let error {
                errorFallbackBuilder(error)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .aspectRatio((options.aspectRatio ?? .square).cgFloatRatio, contentMode: .fit)
        .clipped()
        .task(id: rawUrlString) {
            if debouncedUrlString != rawUrlString {
                try? await Task.sleep(for: .milliseconds(100))
                guard !Task.isCancelled else { return }
                debouncedUrlString = rawUrlString
            }
        }
        .task(id: debouncedUrlString) {
            await loadCurrentVector(urlString: debouncedUrlString)
        }
    }

    @MainActor
    private func loadCurrentVector(urlString: String) async {
        isLoading = true
        error = nil
        loadedData = nil
        fallbackImage = nil
        let loadId = UUID()
        activeLoadId = loadId

        let errorCallback = onGenerationError
        let monitor = RenderUrlMonitor { reportedError, reportedUrl in
            Task { @MainActor in
                // The hop to the main actor can land after the URL changed; drop stale errors.
                guard self.activeLoadId == loadId,
                      self.debouncedUrlString == urlString,
                      reportedUrl == urlString
                else { return }
                self.isLoading = false
                self.error = reportedError
                errorCallback?(reportedError)
            }
        }

        monitor.watch(urlString)

        guard let url = URL(string: urlString) else {
            monitor.mediaFailed(urlString, fallbackMessage: "Failed to load vector")
            await monitor.flush()
            monitor.stop()
            return
        }

        do {
            let request = URLRequest(url: url, cachePolicy: .returnCacheDataElseLoad)
            let (data, response) = try await URLSession.shared.data(for: request)
            guard !Task.isCancelled else {
                monitor.stop()
                return
            }

            if let httpResponse = response as? HTTPURLResponse,
               (200..<300).contains(httpResponse.statusCode),
               !data.isEmpty
            {
                #if canImport(WebKit)
                loadedData = data
                isLoading = false
                monitor.stop()
                #else
                if let decoded = makeSwiftUIImage(from: data) {
                    fallbackImage = decoded
                    isLoading = false
                    monitor.stop()
                } else {
                    monitor.mediaFailed(urlString, fallbackMessage: "Failed to load vector")
                    await monitor.flush()
                    monitor.stop()
                }
                #endif
            } else {
                monitor.mediaFailed(urlString, fallbackMessage: "Failed to load vector")
                await monitor.flush()
                monitor.stop()
            }
        } catch {
            if isSlopCancellationError(error) || Task.isCancelled {
                monitor.stop()
                return
            }
            monitor.mediaFailed(urlString, fallbackMessage: "Failed to load vector")
            await monitor.flush()
            monitor.stop()
        }
    }
}

extension SlopVector where LoaderView == SlopLoadingOverlay, FailureView == SlopDefaultErrorView {
    /// Creates a `SlopVector` using the default shimmer loader and default error overlay.
    public init(
        options: SlopVectorOptions,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil
    ) {
        self.init(
            options: options,
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            loader: { SlopLoadingOverlay() },
            errorFallback: { SlopDefaultErrorView(error: $0, label: "Failed to load vector") }
        )
    }

    /// Creates a `SlopVector` using direct parameters with the default shimmer loader and default error overlay.
    public init(
        bucketId: String? = nil,
        pipelineId: String? = nil,
        siloId: String? = nil,
        prompt: String? = nil,
        metadata: SlopMetadata? = nil,
        version: Int? = nil,
        resultId: String? = nil,
        aspectRatio: ImageAspectRatio? = nil,
        duration: Int? = nil,
        model: String? = nil,
        variables: SlopVariables? = nil,
        baseUrl: String? = nil,
        original: Bool? = nil,
        attachments: [String]? = nil,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil
    ) {
        self.init(
            options: SlopVectorOptions(
                bucketId: bucketId,
                pipelineId: pipelineId,
                siloId: siloId,
                prompt: prompt,
                metadata: metadata,
                version: version,
                resultId: resultId,
                aspectRatio: aspectRatio,
                duration: duration,
                model: model,
                variables: variables,
                baseUrl: baseUrl,
                original: original,
                attachments: attachments
            ),
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError
        )
    }
}

extension SlopVector where FailureView == SlopDefaultErrorView {
    /// Creates a `SlopVector` with a custom `@ViewBuilder` loader and the default error overlay.
    public init(
        options: SlopVectorOptions,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder loader: @escaping () -> LoaderView
    ) {
        self.init(
            options: options,
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            loader: loader,
            errorFallback: { SlopDefaultErrorView(error: $0, label: "Failed to load vector") }
        )
    }

    /// Creates a `SlopVector` using direct parameters with a custom `@ViewBuilder` loader.
    public init(
        bucketId: String? = nil,
        pipelineId: String? = nil,
        siloId: String? = nil,
        prompt: String? = nil,
        metadata: SlopMetadata? = nil,
        version: Int? = nil,
        resultId: String? = nil,
        aspectRatio: ImageAspectRatio? = nil,
        duration: Int? = nil,
        model: String? = nil,
        variables: SlopVariables? = nil,
        baseUrl: String? = nil,
        original: Bool? = nil,
        attachments: [String]? = nil,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder loader: @escaping () -> LoaderView
    ) {
        self.init(
            options: SlopVectorOptions(
                bucketId: bucketId,
                pipelineId: pipelineId,
                siloId: siloId,
                prompt: prompt,
                metadata: metadata,
                version: version,
                resultId: resultId,
                aspectRatio: aspectRatio,
                duration: duration,
                model: model,
                variables: variables,
                baseUrl: baseUrl,
                original: original,
                attachments: attachments
            ),
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            loader: loader
        )
    }
}

extension SlopVector where LoaderView == SlopLoadingOverlay {
    /// Creates a `SlopVector` with the default shimmer loader and a custom `@ViewBuilder` error fallback.
    public init(
        options: SlopVectorOptions,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder errorFallback: @escaping (SlopMachineError) -> FailureView
    ) {
        self.init(
            options: options,
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            loader: { SlopLoadingOverlay() },
            errorFallback: errorFallback
        )
    }

    /// Creates a `SlopVector` using direct parameters with a custom `@ViewBuilder` error fallback.
    public init(
        bucketId: String? = nil,
        pipelineId: String? = nil,
        siloId: String? = nil,
        prompt: String? = nil,
        metadata: SlopMetadata? = nil,
        version: Int? = nil,
        resultId: String? = nil,
        aspectRatio: ImageAspectRatio? = nil,
        duration: Int? = nil,
        model: String? = nil,
        variables: SlopVariables? = nil,
        baseUrl: String? = nil,
        original: Bool? = nil,
        attachments: [String]? = nil,
        alt: String = SlopVectorDefaults.defaultAlt,
        contentMode: ContentMode = .fit,
        onGenerationError: (@Sendable (SlopMachineError) -> Void)? = nil,
        @ViewBuilder errorFallback: @escaping (SlopMachineError) -> FailureView
    ) {
        self.init(
            options: SlopVectorOptions(
                bucketId: bucketId,
                pipelineId: pipelineId,
                siloId: siloId,
                prompt: prompt,
                metadata: metadata,
                version: version,
                resultId: resultId,
                aspectRatio: aspectRatio,
                duration: duration,
                model: model,
                variables: variables,
                baseUrl: baseUrl,
                original: original,
                attachments: attachments
            ),
            alt: alt,
            contentMode: contentMode,
            onGenerationError: onGenerationError,
            errorFallback: errorFallback
        )
    }
}
