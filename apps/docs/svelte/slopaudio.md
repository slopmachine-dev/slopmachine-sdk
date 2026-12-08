---
description: Documentation and API reference for the Svelte SlopAudio component.
---

# Svelte `<SlopAudio />`

The `@slopmachine/svelte` package provides `<SlopAudio />` for rendering AI-generated speech voiceovers and instrumental music tracks from Slop Machine in Svelte 5 applications.

The Svelte component handles URL construction, loading shimmer/spinner states, and error overlays with Svelte 5 `loader` and `errorFallback` snippets.

## Installation

```bash
npm install @slopmachine/svelte
```

## Basic Usage

```svelte
<script>
  import { SlopAudio } from "@slopmachine/svelte";
</script>

<SlopAudio bucketId="my-unique-audio-bucket" />
```

## Advanced Usage

```svelte
<script>
  import { SlopAudio } from "@slopmachine/svelte";
</script>

<SlopAudio
  bucketId="soundtrack-bucket"
  audioSubtype="music"
  genre="synthwave"
  duration={15}
  variables={{ mood: "energetic" }}
  metadata={{ scene: "title_screen" }}
  class="w-full max-w-md"
  controls
  loop
>
  {#snippet loader()}
    <div class="flex h-full items-center justify-center text-sm text-blue-500">
      Composing audio track...
    </div>
  {/snippet}
</SlopAudio>
```

## Error States

```svelte
<script lang="ts">
  import { SlopAudio, type SlopMachineError } from "@slopmachine/svelte";

  function report(error: SlopMachineError) {
    analytics.track("slop_error", { status: error.status, message: error.message });
  }
</script>

<SlopAudio bucketId="my-unique-audio-bucket" onGenerationError={report}>
  {#snippet errorFallback({ error })}
    <p>Couldn't generate this audio: {error.message}</p>
  {/snippet}
</SlopAudio>
```

## Preloading

```svelte
<script>
  import { preloadAudio } from "@slopmachine/svelte";

  preloadAudio({ bucketId: "my-unique-audio-bucket", voice: "Aoede" });
</script>
```

## Props Reference

`SlopAudio` inherits all properties from `SlopAudioOptions` (`bucketId`, `pipelineId`, `audioSubtype`, `voice`, `genre`, `duration`, `negativePrompt`, `version`, `resultId`, `model`, `original`, `variables`, `metadata`, `attachments`, `baseUrl`) plus `class`, `audioClass`, `controls` (default `true`), `autoplay`, `loop`, `muted`, `preload` (default `"metadata"`), `loader` snippet, `errorFallback` snippet, `onGenerationError`, and standard `<audio>` attributes via `...restProps`.
