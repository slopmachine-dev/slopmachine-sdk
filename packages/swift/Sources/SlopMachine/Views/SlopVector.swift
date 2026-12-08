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

#if canImport(WebKit)
private func makeSandboxedSvgHtml(data: Data, contentMode: ContentMode) -> String {
    let base64 = data.base64EncodedString()
    let objectFit = contentMode == .fill ? "cover" : "contain"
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
      img {
        width: 100%;
        height: 100%;
        object-fit: \(objectFit);
        display: block;
      }
    </style>
    </head>
    <body>
      <img src="data:image/svg+xml;base64,\(base64)" alt="" />
    </body>
    </html>
    """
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
            uiView.loadHTMLString(makeSandboxedSvgHtml(data: svgData, contentMode: contentMode), baseURL: nil)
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
            nsView.loadHTMLString(makeSandboxedSvgHtml(data: svgData, contentMode: contentMode), baseURL: nil)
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
/// @version 1.3.0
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
