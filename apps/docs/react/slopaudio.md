---
description: Documentation and API reference for the React SlopAudio component.
---

# React `<SlopAudio />`

The `@slopmachine/react` package provides `<SlopAudio />` for seamlessly rendering AI-generated speech voiceovers and instrumental music tracks from Slop Machine in your React applications.

By default, the component renders a built-in shimmer effect and compact loading spinner while audio is generating or buffering, and exposes standard `<audio>` controls once ready.

## Installation

```bash
npm install @slopmachine/react
```

## Basic Usage

The minimum required prop is `bucketId` (or `pipelineId`).

```tsx
import { SlopAudio } from "@slopmachine/react";

function VoiceoverPlayer() {
  return <SlopAudio bucketId="my-unique-audio-bucket" />;
}
```

## Advanced Usage

You can pass `audioSubtype`, `voice` (for speech), `genre` / `duration` / `negativePrompt` (for music), runtime `variables`, custom `metadata`, and a custom `loader`. `SlopAudio` also inherits standard `<audio>` attributes (excluding `src`, which is managed for you).

```tsx
import { SlopAudio } from "@slopmachine/react";

function SoundtrackPlayer() {
  return (
    <SlopAudio
      bucketId="soundtrack-bucket"
      audioSubtype="music"
      genre="synthwave"
      duration={15}
      variables={{ mood: "energetic" }}
      metadata={{ scene: "title_screen" }}
      className="w-full max-w-md"
      controls
      loop
      loader={
        <div className="flex h-full items-center justify-center text-sm text-blue-500">
          Composing audio track...
        </div>
      }
    />
  );
}
```

## Error States

If the audio fails to generate or load, the component replaces it with a default error message in the same space, so the layout doesn't shift. Use `errorFallback` to render your own UI, and `onGenerationError` to log or report the failure.

```tsx
import { SlopAudio, type SlopMachineError } from "@slopmachine/react";

<SlopAudio
  bucketId="my-unique-audio-bucket"
  errorFallback={(error) => <p>Couldn't generate this audio: {error.message}</p>}
  onGenerationError={(error: SlopMachineError) => {
    analytics.track("slop_error", { status: error.status, message: error.message });
  }}
/>
```

## Preloading

You can import and use `preloadAudio` from `@slopmachine/react` to warm the backend cache before rendering the component.

```tsx
import { preloadAudio } from "@slopmachine/react";

preloadAudio({ bucketId: "my-unique-audio-bucket", voice: "Aoede" });
```

## Props Reference

The `SlopAudio` component inherits from `SlopAudioOptions`, adding `loader`, `errorFallback`, `onGenerationError`, `audioClassName`, and standard HTML `<audio>` attributes.

### `bucketId` / `pipelineId`

**Type:** `string` (One of `bucketId` or `pipelineId` is required)
The unique identifier for the audio bucket (`bucketId`) or multi-step pipeline (`pipelineId`).

### `audioSubtype`

**Type:** `"speech" | "music"` (Optional, buckets only)
Audio generation subtype. Ignored with a one-time console warning when `pipelineId` is set.

### `voice`

**Type:** `string` (Optional, buckets only)
Speech voice preset (e.g. `"Aoede"`, `"Kore"`, `"Zephyr"`, `"Leda"`, `"Puck"`, `"Charon"`, `"Fenrir"`).

### `genre` / `negativePrompt`

**Type:** `string` (Optional, buckets only)
Music genre hint and negative prompt for music buckets.

### `duration`

**Type:** `number | Record<string, number>` (Optional)
Track duration in seconds (music buckets) or a per-step `Record<stepId, number>` map for pipelines.

### `version` / `resultId` / `model` / `original` / `variables` / `metadata` / `attachments` / `baseUrl`

Matches `@slopmachine/core`'s `SlopAudioOptions` (see [Render Audio API](/api/render-audio) and [Render Pipeline API](/api/render-pipeline)).
