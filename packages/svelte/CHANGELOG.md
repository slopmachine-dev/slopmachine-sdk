# @slopmachine/svelte

## 1.7.0

### Minor Changes

- 1d62600: Remove deprecated `thinkingLevel` (`ImageThinkingLevel`) option and `ImageGenerationStepConfig.quality` across Core, React, Svelte, Swift, docs, and plugin step references.

### Patch Changes

- Updated dependencies [1d62600]
  - @slopmachine/core@1.7.0

## 1.6.0

### Patch Changes

- Updated dependencies [61bf7c6]
  - @slopmachine/core@1.6.0

## 1.5.1

### Patch Changes

- Updated dependencies [c77af83]
  - @slopmachine/core@1.5.1

## 1.5.0

### Minor Changes

- eb57d9d: Support all 14 Nano Banana 3 image aspect ratios (`1:4`, `4:1`, `1:8`, `8:1`), intrinsic `SlopImage` / `SlopVector` layout sizing, NB3 image generation and pipeline step types/options (`ImageSize` `512`–`8K`, `colors`, `fonts`, `brandKit`, `background`, `thinkingLevel`, `googleSearch`, `mask`, `subject`, `image_upscale`, `layered_svg`, `image_layer_decomposition` multi-output `backgroundUrl`/`layerUrls`, `depth_map`, `normal_map`), and sanitized, sandboxed-iframe `<SlopVector />` rendering for layered SVGs with externalized Cloud Storage `<image>` layers.

### Patch Changes

- Updated dependencies [eb57d9d]
  - @slopmachine/core@1.5.0

## 1.4.0

### Minor Changes

- be46d55: Add `SlopAudio` and `SlopVector` components, along with `buildAudioUrl`, `buildVectorUrl`, `preloadAudio`, and `preloadVector` helpers for audio, vector, and SVG animation buckets and pipelines.

### Patch Changes

- 0fd4cb3: `SlopAudio` no longer shows its loader forever (blocking the play button) when `preload="none"` is set.
- Updated dependencies [be46d55]
  - @slopmachine/core@1.4.0

## 1.3.0

### Patch Changes

- Updated dependencies [a0401d1]
  - @slopmachine/core@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies [886444c]
  - @slopmachine/core@1.2.0

## 1.1.0

### Minor Changes

- 1bb1353: Forward `version`, `aspectRatio`, `duration`, and `attachments` in `pipelineId` mode (`buildImageUrl`, `buildVideoUrl`, `buildTextUrl`, `buildPipelineUrl`, and `executePipeline`), stop warning on those supported pipeline options in `warnIgnoredPipelineOptions`, enrich `PipelineResult` with `steps` (`mapStepResults`) keyed by `stepId` and `outputKey`, and add `useSlopPipeline` (React) and `createSlopPipeline` (Svelte) for declarative multi-output pipeline consumption, both with `refetch(overrideOptions)` for one-off overrides.

  Pipeline-only values are kept out of bucket URLs: with `bucketId`, per-step `Record<stepId, …>` maps for `aspectRatio`, `duration` and `attachments` (plus `SlopText`'s `aspectRatio`/`duration` and `SlopImage`'s `duration`) are dropped with a one-time console warning. URLs for existing bucket inputs are unchanged. Adds `resolveCssAspectRatio` to core, shared by the React and Svelte media components.

  **Behaviour change for pipeline users:** `aspectRatio` used to be layout-only with `pipelineId` (it sized the container and was not sent to the API). It is now also sent as a pipeline override. Any existing `<SlopImage pipelineId aspectRatio="…">` / `<SlopVideo pipelineId aspectRatio="…">` (or `buildImageUrl`/`buildVideoUrl`/`buildPipelineUrl` calls passing `aspectRatio` with `pipelineId`) gets a new URL, which bypasses existing browser and CDN caches and may produce a different result. Remove `aspectRatio` from the call if you only used it for layout and want the previous URLs.

### Patch Changes

- Updated dependencies [1bb1353]
  - @slopmachine/core@1.1.0

## 1.0.0

### Major Changes

- 2c939d3: Require `apiKey` in `rateResult` options (`POST /api/results/{resultId}/rating` with `x-api-key`, optional `apiBaseUrl`) and remove `rateResult` re-exports from `@slopmachine/react` and `@slopmachine/svelte` since rating is for server-side use only.

### Patch Changes

- Updated dependencies [2c939d3]
  - @slopmachine/core@1.0.0

## 0.9.0

### Minor Changes

- 56eaf03: Component polish (React and Svelte):

  - **`alt` on `SlopImage`:** describe the image for screen readers (or pass `""` for decorative images). The default text is unchanged.
  - **`objectFit` on `SlopVideo`:** matches `SlopImage`; defaults to `"cover"`.
  - **`SlopText` error handling** now matches `SlopImage`/`SlopVideo`:
    - a default "Failed to load text" message instead of an empty element;
    - `onGenerationError(error)`;
    - errors are `SlopMachineError` with the API's message and HTTP `status`;
    - React's `errorFallback` also accepts `(error) => node`.
  - **Stale text fix:** `SlopText` cancels in-flight requests when its props change, so a slow response can no longer replace newer text. This affected Svelte.
  - **Theming:** the loader, shimmer and error states read new `--slop-muted`, `--slop-muted-foreground` and `--slop-shimmer` CSS variables. These fall back to `--muted`/`--muted-foreground`, so the default look is unchanged; set them to style the components independently, or to fix themes whose `--muted` isn't a plain colour.
  - **Svelte now matches React:**
    - `SlopImage`/`SlopVideo` render the media URL immediately, including when server-rendering (previously an empty `src` for 50 ms);
    - later prop changes are debounced by 100 ms, as in React;
    - `SlopText` bypasses the HTTP cache, as React already did;
    - `SlopTextProps` is now exported.
  - **Core:** new `fetchRenderedText(url, { signal })`, shared by both `SlopText` components.

### Patch Changes

- Updated dependencies [56eaf03]
  - @slopmachine/core@0.9.0

## 0.8.1

### Patch Changes

- 9e91dd6: - Passing bucket-only options (`model`, `version`, `original`, `attachments`, video `duration`) together with `pipelineId` now logs a one-time console warning. The pipeline endpoint doesn't support them, and they were previously dropped silently. `aspectRatio` still sizes the component and doesn't warn.
  - `interpolatePrompt` now treats variable names and values literally. Keys containing regex characters (e.g. `{a.b}`) no longer match other placeholders, and values containing `$` are no longer mangled.
  - Clarified that `baseUrl` is a full endpoint URL, not a base URL.
  - Internal: the URL builders share one implementation. Generated URLs are byte-for-byte unchanged, so existing browser and CDN caches stay valid.
- Updated dependencies [9e91dd6]
  - @slopmachine/core@0.8.1

## 0.8.0

### Minor Changes

- 2026601: Packaging fixes:

  - **React Server Components:** `@slopmachine/react` now ships with a `"use client"` directive, so `SlopImage`, `SlopVideo` and `SlopText` can be imported directly from Next.js App Router server components (this previously failed with `useState is not a function`). Server code that needs plain helpers should import them from `@slopmachine/core`.
  - **Smaller installs:** `@slopmachine/core` no longer depends on `@pixerate/schemas` (and transitively `zod`). `ImageAspectRatio` and `VideoAspectRatio` are now defined inline with the same values.
  - **Svelte package is now built** with `@sveltejs/package`: components still ship as uncompiled `.svelte` files, but the entry point is plain JS with generated `.d.ts` types, so non-Vite tooling works and consumers' TypeScript no longer type-checks the SDK's source.
  - **Published files:** packages now publish only `dist/` and `CHANGELOG.md` (previously source, tsconfig and internal docs were included). Core and React are marked `sideEffects: false` for better tree-shaking.
  - **ESM types:** core and React now expose separate type declarations for `import` (`.d.mts`) and `require` (`.d.ts`), fixing ambiguous types for ESM consumers.

### Patch Changes

- Updated dependencies [2026601]
  - @slopmachine/core@0.8.0

## 0.7.0

### Minor Changes

- 2644625: Add error states to `SlopImage` and `SlopVideo` (React and Svelte).

  - When generation or loading fails, the media slot now shows a default error message instead of a broken image or empty video, keeping the layout intact. The failed element is hidden from assistive technology.
  - New `errorFallback` prop (React: node or `(error) => node`; Svelte: snippet receiving `{ error }`) to customise the error UI.
  - New `onGenerationError(error)` callback, called once per URL.
  - Errors are `SlopMachineError` instances (exported from all three packages) carrying the API's error message and HTTP `status` when the API rejected the request.
  - Fixed: a stale URL check could affect the loading state after props changed (React had no request cancellation). Network/CORS failures of the HEAD check no longer end the loading state early; the media element's own load/error events decide.
  - Svelte components no longer render an empty `src` attribute before the URL is ready.
  - Core: new `SlopMachineError`, `checkRenderUrl()` and `createRenderUrlMonitor()` exports.

### Patch Changes

- Updated dependencies [2644625]
  - @slopmachine/core@0.7.0

## 0.6.0

### Minor Changes

- 07c4435: - **Security:** `SlopText` now sanitizes rendered Markdown with DOMPurify, closing an XSS vector where generated text (steerable via user-supplied prompts or variables) could inject scripts or event handlers. During SSR, text is rendered HTML-escaped. The logic lives in a new core export, `renderMarkdown`.
  - Add the `model` option to `SlopImage`, `SlopText`, `buildImageUrl` and `buildTextUrl`. It was documented but never sent to the API.
  - Export `preloadVideo` and `preloadText` from `@slopmachine/react` and `@slopmachine/svelte` (as documented), and the `SlopTextOptions` type from `@slopmachine/react`.
  - `@slopmachine/react` now declares `react` as a peer dependency and no longer installs unused runtime dependencies (Radix UI, lucide-react, shiki, Tailwind plugins, class-variance-authority, @types/marked).

### Patch Changes

- Updated dependencies [07c4435]
  - @slopmachine/core@0.6.0

## 0.5.0

### Minor Changes

- 119e423: Add `rateResult` function to allow rating generated results as good, bad, or clearing their rating.

### Patch Changes

- Updated dependencies [119e423]
  - @slopmachine/core@0.5.0

## 0.4.0

### Minor Changes

- 25bf4d8: Remove quality prop and query parameter across SDK and components.

### Patch Changes

- Updated dependencies [25bf4d8]
  - @slopmachine/core@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [fbdeaec]
  - @slopmachine/core@0.3.0

## 0.2.0

### Minor Changes

- 15b923d: Switch pipeline execution parameters to use pipelineId (with optional siloId) instead of pipelineKey.

### Patch Changes

- Updated dependencies [15b923d]
  - @slopmachine/core@0.2.0
