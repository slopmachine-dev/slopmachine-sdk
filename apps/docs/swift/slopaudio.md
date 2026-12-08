---
description: Documentation and API reference for the Swift / SwiftUI SlopAudio view.
---

# SwiftUI `SlopAudio`

The `SlopMachine` Swift package provides `SlopAudio` for rendering AI-generated speech voiceovers and instrumental music tracks in SwiftUI across iOS 17+, macOS 14+, tvOS 17+, and visionOS 1+.

By default, `SlopAudio` shows an animated shimmer placeholder while loading and renders a compact playback bar with play/pause button, progress bar, and elapsed/total time once ready.

## Basic Usage

```swift
import SwiftUI
import SlopMachine

struct VoiceoverView: View {
    var body: some View {
        SlopAudio(
            bucketId: "my-unique-audio-bucket",
            voice: "Aoede",
            variables: ["productName": "Slop Machine"]
        )
    }
}
```

## Advanced Usage with Pipelines & Error Handling

```swift
import SwiftUI
import SlopMachine

struct SoundtrackView: View {
    var body: some View {
        SlopAudio(
            pipelineId: "pipe_live_abc123",
            prompt: "Upbeat synthwave backing track",
            duration: 15,
            autoPlay: true,
            loop: true,
            onGenerationError: { error in
                print("SlopAudio error (\(error.status ?? -1)): \(error.message)")
            }
        ) {
            ProgressView("Generating audio...")
        } errorFallback: { error in
            Text("Couldn't generate audio: \(error.message)")
        }
    }
}
```

## Preloading

Use `preloadAudio` to warm the backend generation cache and `AVURLAsset` playable metadata ahead of presentation:

```swift
import SlopMachine

Task {
    try? await preloadAudio(
        SlopAudioOptions(
            bucketId: "my-unique-audio-bucket",
            audioSubtype: .speech,
            voice: "Aoede"
        )
    )
}
```

## Parameters Reference

### `bucketId` / `pipelineId` / `siloId` / `prompt`
Target a pre-templated Bucket (`bucketId`) or a multi-step Pipeline (`pipelineId` + `prompt`).

### `audioSubtype` / `voice` / `genre` / `duration` / `negativePrompt`
Bucket-level audio configuration matching `SlopAudioOptions` in `@slopmachine/core` (`audioSubtype`: `.speech` or `.music`).

### `autoPlay` / `loop` / `muted` / `controls`
**Types:** `Bool` (Defaults: `autoPlay = false`, `loop = false`, `muted = false`, `controls = true`)
Controls playback behavior and whether the compact playback control bar is rendered.
