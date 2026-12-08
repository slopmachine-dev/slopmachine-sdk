---
description: Getting started guide and core concepts for the Slop Machine SDK.
---

# Getting Started

Welcome to the **Slop Machine SDK** documentation!

Slop Machine is a powerful tool to seamlessly integrate AI-generated images, videos, audio, vectors, and text into your React, Svelte, and SwiftUI applications. It handles all the heavy lifting of calling the Slop Machine API, displaying loading states, rendering shimmer effects, and gracefully showing the resulting media.

The core package `@slopmachine/core` contains the shared logic and utilities, while framework-specific packages like `@slopmachine/react` and `@slopmachine/svelte` provide idiomatic components for a superior Developer Experience (DX).

## Installation

Depending on your framework, install the respective package via your favorite package manager.

### React

```bash
npm install @slopmachine/react @slopmachine/core
```

### Svelte

```bash
npm install @slopmachine/svelte @slopmachine/core
```

### Swift / SwiftUI (Swift Package Manager)

Add `slopmachine-sdk` to your `Package.swift` or via Xcode (**File &rarr; Add Package Dependencies...**):

```swift
dependencies: [
    .package(url: "https://github.com/slopmachine-dev/slopmachine-sdk.git", branch: "main")
],
targets: [
    .target(
        name: "MyApp",
        dependencies: [
            .product(name: "SlopMachine", package: "slopmachine-sdk")
        ]
    )
]
```

::: info
The Swift package is not tagged with SwiftPM-compatible versions yet (the repository's tags are npm changesets tags such as `@slopmachine/core@0.9.0`), so depend on the `main` branch for now. Versioned tags will come later.
:::

### AI Agent Skill & MCP CLI Bootstrap

Using an AI coding agent (Claude Code, Cursor, Antigravity, Windsurf, Codex)? Install the open-source Slop Machine Agent Skill and configure the remote MCP server in one command:

```bash
npx skills add slopmachine-dev/slopmachine-sdk
# or run the interactive CLI bootstrapper:
npx @slopmachine/core init
```

See the **[Agent Skill & MCP Setup Guide](/agent-skill)** for `/connect` device-code authentication, MCP server configuration, and zero-UI pipeline authoring.

## Core Concepts: Buckets vs Pipelines

Slop Machine provides two powerful paradigms for AI generation:

### 1. Buckets (Pre-Templated)
Ideal when prompt templates and guardrails are defined in advance in the Slop Machine dashboard. Developers supply dynamic variables at runtime (e.g. `{ username: "Alice", theme: "retro" }`) as well as optional custom `metadata` (e.g. `{ userId: "usr_123", feature: "avatar" }`) to attach arbitrary contextual data to the generation request and result document.
- Identified by `bucketId`.
- Prompt structure is pre-configured and managed by versions in the Silo.
- Supports runtime `variables`, `metadata`, and temporary `attachments`.

### 2. Pipelines (Developer Runtime Control)
Ideal when external processes or users supply dynamic prompts on demand, or when multi-step chaining (e.g., text generation &rarr; video generation &rarr; audio &rarr; video text compositing) is required.
- Identified by `pipelineId` (and optional `siloId`).
- Developers supply the runtime `prompt`, optional `version`, `aspectRatio`, `duration`, `attachments`, `variables`, and arbitrary `metadata`.
- Multi-output pipelines can be consumed declaratively via `useSlopPipeline` (React) or `createSlopPipeline` (Svelte), with `steps` keyed by `stepId` and `outputKey`.
- Results are tracked and organized in the Silo's Pipeline repository.

Under the hood, `SlopImage`, `SlopVideo`, `SlopAudio`, `SlopVector`, and `SlopText` handle:

- Constructing the appropriate API URL (for both Buckets and Pipelines).
- Showing a built-in shimmer effect and spinner while the media is generating or loading.
- Exposing a `loader` / `fallback` prop to let you fully customize the loading state if desired.
- Smoothly transitioning to the media once it has finished loading.

## Theming

The built-in loading and error states use your app's `--muted` and `--muted-foreground` CSS variables when they're defined (as in shadcn/ui themes), with neutral grey fallbacks. To style the components independently of your theme, set these variables, which take precedence:

| Variable | Used for | Default |
| :------- | :------- | :------ |
| `--slop-muted` | Loader and error background | `var(--muted, #f3f4f6)` |
| `--slop-muted-foreground` | Spinner, icon and message colour | `var(--muted-foreground, #6b7280)` |
| `--slop-shimmer` | Highlight of the loading shimmer | `var(--muted-foreground, #e5e7eb)` |

```css
:root {
  --slop-muted: #eef2ff;
  --slop-shimmer: #ffffff;
}
```

If your theme stores colours as bare channel values (e.g. shadcn/ui's older `--muted: 210 40% 96.1%` format), wrap them so they're valid colours:

```css
:root {
  --slop-muted: hsl(var(--muted));
  --slop-muted-foreground: hsl(var(--muted-foreground));
}
```

### Next Steps

Head over to the specific documentation for your framework to see usage examples and detailed API references:

- [Render Pipeline API Reference](/api/render-pipeline)
- [Render Image API Reference](/api/render-image)
- [Render Video API Reference](/api/render-video)
- [Render Text API Reference](/api/render-text)
- [Render Audio API Reference](/api/render-audio)
- [Render Vector API Reference](/api/render-vector)
- [React `SlopImage` Component](/react/slopimage)
- [React `SlopVideo` Component](/react/slopvideo)
- [React `SlopAudio` Component](/react/slopaudio)
- [React `SlopVector` Component](/react/slopvector)
- [React `SlopText` Component](/react/sloptext)
- [Svelte `SlopImage` Component](/svelte/slopimage)
- [Svelte `SlopVideo` Component](/svelte/slopvideo)
- [Svelte `SlopAudio` Component](/svelte/slopaudio)
- [Svelte `SlopVector` Component](/svelte/slopvector)
- [Svelte `SlopText` Component](/svelte/sloptext)
- [SwiftUI `SlopImage` View](/swift/slopimage)
- [SwiftUI `SlopVideo` View](/swift/slopvideo)
- [SwiftUI `SlopAudio` View](/swift/slopaudio)
- [SwiftUI `SlopVector` View](/swift/slopvector)
- [SwiftUI `SlopText` View & Core Utilities](/swift/sloptext)
