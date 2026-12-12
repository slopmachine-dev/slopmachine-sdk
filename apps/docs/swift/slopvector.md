---
description: Documentation and API reference for the Swift / SwiftUI SlopVector view.
---

# SwiftUI `SlopVector`

The `SlopMachine` Swift package provides `SlopVector` for rendering static SVG vectors and CSS/SMIL-animated SVGs in SwiftUI across iOS 17+, macOS 14+, and visionOS 1+.

::: info Platform Support Note
On iOS, macOS, and visionOS, `SlopVector` renders SVG data (including CSS `@keyframes`, SMIL animations, and hybrid layered SVGs with externalized `<image href="https://...">` Cloud Storage raster layers) as sanitized inline `<svg>` markup inside a sandboxed, transparent `WKWebView` with JavaScript disabled (`allowsContentJavaScript = false`). On tvOS (where `WebKit` is unavailable), `SlopVector` falls back to `UIImage(data:)`, which does not decode raw `.svg` files.
:::

## Basic Usage

```swift
import SwiftUI
import SlopMachine

struct MascotVectorView: View {
    var body: some View {
        SlopVector(
            bucketId: "my-unique-vector-bucket",
            variables: ["mascot": "owl"]
        )
        .frame(width: 200)
    }
}
```

## Advanced Usage with Pipelines & Error Handling

```swift
import SwiftUI
import SlopMachine

struct AnimatedVectorView: View {
    var body: some View {
        SlopVector(
            pipelineId: "pipe_live_abc123",
            prompt: "Looping idle bounce animation for an owl mascot",
            aspectRatio: .square,
            duration: 4,
            contentMode: .fit,
            onGenerationError: { error in
                print("SlopVector error (\(error.status ?? -1)): \(error.message)")
            }
        ) {
            ProgressView("Generating vector...")
        } errorFallback: { error in
            Text("Couldn't generate vector: \(error.message)")
        }
    }
}
```

## Preloading

Use `preloadVector` to warm the backend generation and `URLCache` ahead of presentation:

```swift
import SlopMachine

Task {
    try? await preloadVector(
        SlopVectorOptions(
            bucketId: "my-unique-vector-bucket",
            variables: ["mascot": "owl"]
        )
    )
}
```

## Parameters Reference

### `bucketId` / `pipelineId` / `siloId` / `prompt`
Target a pre-templated Bucket (`bucketId`, routed to `renderVector`) or a multi-step Pipeline (`pipelineId` + `prompt`).

### `aspectRatio`
**Type:** `ImageAspectRatio?` (Optional; layout box defaults to `.square` / `"1:1"` when `nil`, and omitted from bucket URLs when `nil`).

### `duration`
**Type:** `Int?`
Target loop duration in seconds for SVG animation buckets or pipelines.

### `alt`
**Type:** `String` (Default: `"Vector graphic produced by Slop Machine (slopmachine.dev)"`)
Accessibility label applied to the rendered graphic.

### `contentMode`
**Type:** `ContentMode` (Default: `.fit`)
Controls how the SVG scales inside its frame (`.fit` or `.fill`).
