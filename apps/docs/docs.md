---
description: Complete index and reference guide to all Slop Machine SDK documentation.
---

# Documentation Index

Welcome to the Slop Machine documentation. Here you will find guides, API references, component documentation, and examples for integrating AI-generated images, videos, text, and multi-step pipelines into your applications.

---

## 🚀 Getting Started

- **[Getting Started](/getting-started)**  
  Introduction to the Slop Machine SDK, installation instructions for React and Svelte, and core architectural concepts (**Buckets** vs **Pipelines**).
- **[Agent Skill & MCP Setup](/agent-skill)**  
  One-line installation (`npx skills add slopmachine-dev/slopmachine-sdk`), CLI onboarding (`npx @slopmachine/core init`), `/connect` device-code handshake, remote MCP configuration, and zero-UI pipeline playbooks.

---

## ⚡ API Reference

Direct cloud function endpoints for media rendering, pipeline execution, and file attachments:

- **[Render Pipeline API](/api/render-pipeline)**  
  Execute multi-step AI pipelines dynamically using secret pipeline keys. Supports prompt chaining (text &rarr; video &rarr; composite), dynamic variables, and custom metadata persistence.
- **[Render Image API](/api/render-image)**  
  Generate and retrieve dynamic images using bucket templates, custom variables, aspect ratio constraints, and cache controls.
- **[Render Video API](/api/render-video)**  
  Generate dynamic AI video clips with motion models, custom variables, durations, and aspect ratios.
- **[Render Text API](/api/render-text)**  
  Generate AI copywriting, dynamic slogans, and text snippets using templated prompt buckets.
- **[Render Audio API](/api/render-audio)**  
  Generate speech voiceovers and instrumental music tracks using templated prompt buckets.
- **[Render Vector API](/api/render-vector)**  
  Generate scalable SVG vectors and CSS/SMIL-animated SVGs using templated prompt buckets.
- **[Upload Temp Attachment API](/api/upload-temp-attachment)**  
  Upload temporary media files (images/attachments) to pass to generation endpoints via the `attachments` parameter.
- **[Rate Result API](/api/rate-result)**  
  Rate generated results as "good", "bad", or reset ratings using an authenticated API key.

---

## ⚛️ React SDK (`@slopmachine/react`)

Components and hooks tailored for React applications with built-in loading states and zero layout shifts:

- **[`<SlopImage />` Component](/react/slopimage)**  
  Render generative images with automatic shimmer placeholders, aspect ratio preservation, custom loader slots, and preloading helpers.
- **[`<SlopVideo />` Component](/react/slopvideo)**  
  Render generative videos with looping, autoplay, shimmer loading states, and poster fallbacks.
- **[`<SlopText />` Component](/react/sloptext)**  
  Render dynamic generative copy with custom loading skeletons and fallback support.
- **[`<SlopAudio />` Component](/react/slopaudio)**  
  Render generative speech and music audio with built-in shimmer placeholders and audio controls.
- **[`<SlopVector />` Component](/react/slopvector)**  
  Render generative SVG vectors and animated SVGs with aspect ratio preservation and loading skeletons.
- **[`useSlopPipeline` Hook](/api/render-pipeline#multi-output-pipelines-usesloppipeline-createsloppipeline)**  
  Declarative React hook for executing multi-output pipelines and reading step outputs via `steps` keyed by `stepId` or `outputKey`.

---

## 🟧 Svelte SDK (`@slopmachine/svelte`)

Idiomatic Svelte components and rune/store helpers for rendering generative media:

- **[`<SlopImage />` Component](/svelte/slopimage)**  
  Svelte component for rendering generative images with shimmer loading animations and aspect ratio retention.
- **[`<SlopVideo />` Component](/svelte/slopvideo)**  
  Svelte component for rendering generative videos with smooth playback and loading states.
- **[`<SlopText />` Component](/svelte/sloptext)**  
  Svelte component for rendering dynamic text and copywriting.
- **[`<SlopAudio />` Component](/svelte/slopaudio)**  
  Svelte component for rendering generative speech and music audio with built-in loading states.
- **[`<SlopVector />` Component](/svelte/slopvector)**  
  Svelte component for rendering SVG vectors and animated SVGs with aspect ratio retention.
- **[`createSlopPipeline` Helper](/api/render-pipeline#multi-output-pipelines-usesloppipeline-createsloppipeline)**  
  Svelte 5 rune and store helper for executing multi-output pipelines and reading step outputs via `steps` keyed by `stepId` or `outputKey`.

---

## 🐦 Swift / SwiftUI SDK (`SlopMachine`)

Native Swift 6 and SwiftUI views and async/await utilities for iOS 17+, macOS 14+, tvOS 17+, and visionOS 1+:

- **[`SlopImage` View](/swift/slopimage)**  
  SwiftUI view for rendering generative images with zero-layout-shift aspect ratio reservation, shimmer loading animations, custom `@ViewBuilder` loaders/error fallbacks, and `URLCache` preloading.
- **[`SlopVideo` View](/swift/slopvideo)**  
  SwiftUI view backed by `AVQueuePlayer` and `AVPlayerLooper` for rendering generative videos with smooth looping, autoplay, and error inspection.
- **[`SlopText` View & Core Utilities](/swift/sloptext)**  
  SwiftUI view for rendering dynamic text with inline Markdown styling via `AttributedString(markdown:)` (headings, lists and code blocks are not rendered), plus `executePipeline`, `uploadTempAttachment`, and `rateResult`.
- **[`SlopAudio` View](/swift/slopaudio)**  
  SwiftUI view backed by `AVQueuePlayer` and `AVPlayerLooper` for rendering speech and music audio with compact playback controls.
- **[`SlopVector` View](/swift/slopvector)**  
  SwiftUI view for rendering static SVG vectors and animated SVGs with aspect ratio reservation and error overlays.

---

## 🛠️ Core Package (`@slopmachine/core`)

Shared TypeScript utilities, types, and client-side execution helpers:

- **URL Builders**: `buildImageUrl`, `buildVideoUrl`, `buildAudioUrl`, `buildVectorUrl`, `buildTextUrl`, `buildPipelineUrl`
- **Preloading Utilities**: `preloadImage`, `preloadVideo`, `preloadAudio`, `preloadVector`, `preloadText`
- **Pipeline Execution**: `executePipeline` and `mapStepResults` for programmatic, typed server/client pipeline execution with `steps` lookup by `stepId` and `outputKey`
- **File Upload Helpers**: `uploadTempAttachment` for base64 file uploads

---

## 🎮 Interactive Demos

Explore live interactive sandboxes with real-time parameter tweaking:

- **[React Interactive Demo](https://docs.slopmachine.dev/demo-react/)**
- **[Svelte Interactive Demo](https://docs.slopmachine.dev/demo-svelte/)**
