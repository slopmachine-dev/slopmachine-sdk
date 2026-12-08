# Slop Machine SDK

The official SDK for integrating Slop Machine into your web applications. Provide a top-tier Developer Experience (DX) for seamlessly rendering AI-generated images and videos in your apps.

![Slop Machine Infographic](https://us-central1-slopmachine-12bfb.cloudfunctions.net/renderImage?bucketId=0Risb3L5eS76tidF3ug9&resultId=C7rAqS6PkHL70lyHLVtV)

[![npm version](https://img.shields.io/npm/v/@slopmachine/core.svg)](https://www.npmjs.com/package/@slopmachine/core)
[![License](https://img.shields.io/github/license/slopmachine-dev/slopmachine-sdk.svg)](https://github.com/slopmachine-dev/slopmachine-sdk/blob/main/LICENSE)

## Packages

This monorepo contains the following packages:

- [`@slopmachine/core`](packages/core/README.md) - Core utility functions and API client for Slop Machine.
- [`@slopmachine/react`](packages/react/README.md) - React components (`<SlopImage />`, `<SlopVideo />`, `<SlopAudio />`, `<SlopVector />`, `<SlopText />`) with built-in loading states and layout shift prevention.
- [`@slopmachine/svelte`](packages/svelte/README.md) - Svelte components (`<SlopImage />`, `<SlopVideo />`, `<SlopAudio />`, `<SlopVector />`, `<SlopText />`) for seamless integration in Svelte/SvelteKit projects.
- [`SlopMachine` (Swift / SwiftUI)](packages/swift) - Native Swift 6 / SwiftUI package (`SlopImage`, `SlopVideo`, `SlopAudio`, `SlopVector`, `SlopText`) distributed via Swift Package Manager for iOS, macOS, tvOS, and visionOS.

## Installation

Install the package for your preferred framework:

### React

```bash
npm install @slopmachine/react
```

### Svelte

```bash
npm install @slopmachine/svelte
```

### Vanilla JS / Core

```bash
npm install @slopmachine/core
```

### Swift / SwiftUI (Swift Package Manager)

```swift
dependencies: [
    .package(url: "https://github.com/slopmachine-dev/slopmachine-sdk.git", branch: "main")
]
```

> [!NOTE]
> The Swift package is not tagged with SwiftPM-compatible versions yet (the repository's tags are npm changesets tags such as `@slopmachine/core@0.9.0`), so depend on the `main` branch for now. Versioned tags will come later.

### AI Agent Skill & MCP Setup

Give your coding agent (Claude Code, Cursor, Antigravity, Windsurf, Codex) end-to-end access to Slop Machine workspaces, multi-step pipelines, and SDK components without needing the web UI:

```bash
# Install the open-source Agent Skill (skills/slopmachine/SKILL.md)
npx skills add slopmachine-dev/slopmachine-sdk

# Or sign in, configure MCP, and install the skill in one step
npx @slopmachine/core init
```

`init` signs you in with the OAuth device flow (RFC 8628), so it works over SSH, in containers and on machines without a browser: it prints a link and a code, and you approve on any device. Then give your agent a token with `export SLOPMACHINE_API_KEY="$(npx @slopmachine/core token)"`, which refreshes the stored sign-in when it's close to expiring. Agents can also run the device flow themselves; see [skills/slopmachine/SKILL.md](skills/slopmachine/SKILL.md).

Antigravity users can install the MCP server and the skill together as a plugin, which signs in with OAuth on first use (no key needed). See [plugins/slopmachine](plugins/slopmachine/README.md):

```bash
agy plugin install https://github.com/slopmachine-dev/slopmachine-sdk/tree/main/plugins/slopmachine
```

## Quick Start

### React

The components handle loading states with a built-in shimmer effect and loading spinner, ensuring the layout respects the `aspectRatio` without layout shifts (CLS).

```tsx
import { SlopImage, SlopVideo } from "@slopmachine/react";

function App() {
  return (
    <div style={{ width: "300px" }}>
      <SlopImage
        bucketId="my-unique-bucket-id"
        aspectRatio="16:9"
        variables={{ theme: "cyberpunk" }}
      />

      <SlopVideo bucketId="my-video-bucket" aspectRatio="16:9" />
    </div>
  );
}
```

### Svelte

```svelte
<script>
  import { SlopImage, SlopVideo } from "@slopmachine/svelte";
</script>

<div style="width: 300px;">
  <SlopImage
    bucketId="my-unique-bucket-id"
    aspectRatio="16:9"
    variables={{ theme: "cyberpunk" }}
  />

  <SlopVideo bucketId="my-video-bucket" aspectRatio="16:9" />
</div>
```

### Swift / SwiftUI

```swift
import SwiftUI
import SlopMachine

struct ContentView: View {
    var body: some View {
        VStack(spacing: 16) {
            SlopImage(
                bucketId: "my-unique-bucket-id",
                aspectRatio: .landscape16x9,
                variables: ["theme": "cyberpunk"]
            )

            SlopVideo(
                bucketId: "my-video-bucket",
                aspectRatio: .landscape16x9
            )
        }
        .frame(width: 300)
    }
}
```

## Demos

Check out our live interactive demos to see the components in action:

- [React Demo](https://docs.slopmachine.dev/demo-react/)
- [Svelte Demo](https://docs.slopmachine.dev/demo-svelte/)

## Documentation

For full documentation, advanced usage, and API reference, please see our [Docs](https://docs.slopmachine.dev/).

## Contributing

If you want to contribute to the SDK or run the project locally, please see [BUILDING.md](BUILDING.md) for instructions on setting up your development environment.

## License

MIT License
