# Gotchas, Pitfalls, and Workarounds

A living registry of known issues, pitfalls, framework quirks, build errors, and their corresponding solutions or workarounds across the Slop Machine SDK monorepo.

> **For AI Agents & Developers:** Consult this file before starting tasks or diagnosing issues. If you encounter a new pitfall and solve it, add an entry below following the standard format.

---

## Entry Template

When adding a new entry, use the following structure:

```markdown
### [Short descriptive title of the issue]

- **Affected Area:** `<packages/apps/tools affected>`
- **Symptoms / Error:** Describe the unexpected behavior, failure, or error message.
- **Root Cause:** Explain why this happens.
- **Solution / Workaround:** Provide the fix, workaround, or recommended alternative.
```

---

## Known Gotchas

### Package changes not reflected in demo apps or docs

- **Affected Area:** `packages/*`, `apps/*`
- **Symptoms / Error:** Changes made in `@slopmachine/core` or `@slopmachine/react` do not show up when running `npm run dev:react` or viewing docs.
- **Root Cause:** Local workspace dependencies link to the built output in `dist/` rather than raw TypeScript source files.
- **Solution / Workaround:** Run `npm run build:packages` (or `npm run build`) whenever you modify code in `packages/*` before running dev servers.

---

### PR CI failure due to missing Changeset

- **Affected Area:** `packages/core`, `packages/react`, `packages/svelte`, GitHub Actions CI
- **Symptoms / Error:** The "Check for changeset on PRs" CI step fails with `Some packages have been changed but no changesets were found` from `npx changeset status --since=origin/main`.
- **Root Cause:** Files in a publishable package changed in this PR without a changeset added in this PR. A changeset already pending on `main` doesn't count. PRs touching only docs, demos, `demo-shared`, CI or root files never need one.
- **Solution / Workaround:** Run `npm run changeset`, select the affected packages, specify the bump type (major, minor, patch), enter a summary, and commit the generated markdown file. If the package change shouldn't produce a release (tests, dev tooling, comments), commit an empty changeset from `npx changeset add --empty`.

---

### Svelte 5 Runes requirement

- **Affected Area:** `packages/svelte`, `apps/demo-svelte`
- **Symptoms / Error:** Using legacy Svelte 4 reactivity syntax (`let x = ...; $: double = x * 2;`) or standard prop exports (`export let prop;`) causes compiler warnings or breaks reactivity.
- **Root Cause:** `@slopmachine/svelte` targets Svelte 5 exclusively and requires runes for state and props.
- **Solution / Workaround:** Use Svelte 5 runes exclusively: `$props()` for props with `...restProps`, `$state()` for local state, `$derived()` for computed values, and `$effect()` for side effects.

---

### Svelte package is built with `svelte-package`, not bundled

- **Affected Area:** `packages/svelte`, `apps/demo-svelte`
- **Symptoms / Error:** Svelte changes don't show up in the demo, or `@slopmachine/svelte` can't be resolved, because `dist/` is missing or stale.
- **Root Cause:** The package is built with `@sveltejs/package` (`svelte-package -i src -o dist`). It still ships **uncompiled** `.svelte` components so the consumer's Svelte compiler handles them, but `index.ts` becomes `index.js` and every component gets a `.svelte.d.ts`. `"svelte"`, `"types"` and `"exports"` point at `dist/`. Components keep `lang="ts"` on purpose, because Svelte 5 compiles TypeScript in components natively.
- **Solution / Workaround:** Run `npm run build:packages` after changing `packages/svelte/src` (like the other packages). Never point `package.json` back at `src/`, and never bundle or pre-compile the components.

---

### Stale `node_modules` surfaces as misleading type errors

- **Affected Area:** `packages/core`, `packages/react`, `packages/svelte`
- **Symptoms / Error:** `npm run build:packages` fails with `TS2307: Cannot find module '<some dependency>'` (originally `@pixerate/schemas`, since removed) in core, followed by `TS7016: Could not find a declaration file for module '@slopmachine/core'` and `Property 'bucketId' does not exist on type 'SlopTextProps'` in react/svelte. The JS bundles still emit, so `dist/` looks partly built.
- **Root Cause:** `node_modules` is out of sync with `package-lock.json` (a dependency was never installed). Core's DTS step fails, so no `dist/index.d.ts` is written, and every downstream package loses the core types. The SlopText "missing property" errors are a side effect, not real bugs.
- **Solution / Workaround:** Run `npm ci` at the repo root, then `npm run build:packages`. Check `npm ls <dependency>` if in doubt.

---

### DOMPurify silently stops sanitizing if imported before a DOM exists

- **Affected Area:** `packages/core` (`renderMarkdown`), tests or SSR setups that create a DOM after import
- **Symptoms / Error:** Sanitized output is either fully HTML-escaped or, worse, returned unsanitized, even though `window` exists by the time `sanitize()` is called.
- **Root Cause:** The default `dompurify` export initialises once at import time. If no `window` existed then (Node, or jsdom set up after the import), `isSupported` is `false` forever, and in that state `DOMPurify.sanitize()` returns its input **unchanged**.
- **Solution / Workaround:** Never call the default export's `sanitize` directly. Create an instance lazily with `DOMPurify(window)` at call time and check `isSupported`, falling back to HTML-escaping (see `getPurifier()` in `packages/core/src/index.ts`).

---

### Media `error` event fires before the API's error detail is available

- **Affected Area:** `packages/core` (`createRenderUrlMonitor`), `SlopImage` / `SlopVideo` in `packages/react` and `packages/svelte`
- **Symptoms / Error:** A failed generation (e.g. HTTP 400 "Missing required variable") is reported as a generic "Failed to load image" with no `status`, even though the API returned a detailed JSON error.
- **Root Cause:** The `<img>`/`<video>` element requests the URL directly and fires `error` as soon as it gets a non-media response. The detail can only be read by the separate `HEAD` check plus a follow-up `GET`, which finishes later. Reporting whichever failure arrives first means the generic one usually wins.
- **Solution / Workaround:** Route both failure sources through `createRenderUrlMonitor`. On a media `error` it waits for the shared URL check and reports the API error when there is one, falling back to the generic message. It also reports at most once per URL and drops results for URLs that are no longer current. Don't add a second, independent error path in components.

---

### TypeScript 6: no `baseUrl`, and `@types/*` are no longer auto-included

- **Affected Area:** every workspace's `tsconfig*.json`, `packages/core` (`src/cli.ts`, `src/bin.ts`), `typescript` / `@sveltejs/package` / `typescript-eslint` versions
- **Symptoms / Error:** Adding `baseUrl` to a tsconfig fails every `tsup` DTS build and `tsc` run with `TS5101: Option 'baseUrl' is deprecated`. Core's type-check fails with `TS2591: Cannot find name 'process'` / `'node:fs'` and `TS2503: Cannot find namespace 'NodeJS'` if its `types` entry is removed. Bumping TypeScript to 6.1+ breaks linting.
- **Root Cause:** The repo is on TypeScript 6.0 (required by `@sveltejs/package` 3.x). TS 6 deprecates `baseUrl` (TS 7 removes it) and no longer loads every `@types/*` package by default; before, core silently picked up the `@types/node` hoisted from `apps/demo-svelte`. `typescript-eslint` 8 only supports `typescript <6.1.0`.
- **Solution / Workaround:** Write `paths` without `baseUrl`, using `./`-relative targets (they resolve relative to the tsconfig). Declare the ambient types a workspace needs explicitly: core has `"types": ["node"]` and its own `@types/node` (pinned to the Node 24 runtime so the CLI doesn't use newer APIs). Keep `typescript` on `~6.0.x` until `typescript-eslint` supports a newer minor.

---

### `"use client"` must be added as a tsup banner

- **Affected Area:** `packages/react`
- **Symptoms / Error:** Importing `SlopImage` / `SlopVideo` / `SlopText` from a React Server Component (e.g. a Next.js App Router page) fails the build with `useState is not a function`. A `"use client"` line at the top of a source file has no effect.
- **Root Cause:** esbuild (used by tsup) drops module-level directives when bundling, so `"use client"` written in source never reaches `dist/`.
- **Solution / Workaround:** Add the directive with `banner: { js: '"use client";' }` in `packages/react/tsup.config.ts` (already configured), and check that `dist/index.mjs` and `dist/index.js` start with it. The whole entry is client-only, so server code that needs plain helpers (URL builders, `rateResult`, `SlopMachineError`) should import them from `@slopmachine/core`.

---

### Changing generated URLs busts every browser and CDN cache

- **Affected Area:** `packages/core` (`buildImageUrl`, `buildVideoUrl`, `buildTextUrl`, `buildPipelineUrl`, `toQuery`)
- **Symptoms / Error:** After a harmless-looking refactor, every image and video re-downloads (and may re-request generation) for all users, even though the backend returns the same cached result.
- **Root Cause:** Browsers and CDNs cache by the exact URL string. Reordering query parameters, changing how values are encoded, or adding a parameter with a default value produces a new URL for identical inputs.
- **Solution / Workaround:** Keep the order of entries passed to `toQuery` as-is, and only add parameters that are omitted when unset. Every JSON-object parameter goes through `canonicalJson` in `toQuery` (keys sorted at every depth, `undefined` dropped), so the key order a caller writes never changes the URL. Swift must emit the same order: `canonicalJSONOrder` for `variables` / `metadata`, and alphabetical keys in the hand-written directive serializers (`colors`, `fonts`, `brandKit`). `packages/core/test/url-stability.test.ts` pins exact URL strings; if it fails, treat that as a cache-busting change, not a test to update.

---

### Swift `Dictionary` hash seed randomization and `URLComponents` query encoding break CDN cache parity

- **Affected Area:** `packages/swift` (`SlopURLBuilder`, `SlopVariables`, `SlopMetadata`)
- **Symptoms / Error:** Serializing a standard Swift `[String: Any]` with `JSONSerialization` randomizes key order across process launches, and `URLComponents.queryItems` leaves `:` and `/` unescaped while encoding spaces as `%20` instead of `+`, producing URLs that differ from `@slopmachine/core`'s `URLSearchParams` output.
- **Root Cause:** Swift randomizes `Dictionary` iteration order per launch and Foundation's `URLQueryItem` uses RFC 3986 query allowed characters rather than WHATWG `application/x-www-form-urlencoded` (`URLSearchParams`).
- **Solution / Workaround:** Always use `SlopVariables` and `SlopMetadata` (URL serialization sorts their keys via `canonicalJSONOrder`, matching `canonicalJson` in core) together with `encodeURLSearchParam` and `encodeJSONStringLiteral` in `SlopURLBuilder.swift`. Verify changes with `swift test` against `URLStabilityTests.swift`.

---

### Swift Testing `#expect(cgFloat == 16.0 / 9.0)` always fails

- **Affected Area:** `packages/swift` tests (Swift Testing `#expect`)
- **Symptoms / Error:** `#expect(ImageAspectRatio.landscape16x9.cgFloatRatio == 16.0 / 9.0)` fails in CI (and locally) even though the values are equal; the failure shows the right-hand side as an `AnyHashable`-wrapped value.
- **Root Cause:** The `#expect` macro expands the comparison into a generic expression, and the untyped floating-point literal division on the right-hand side is not inferred as `CGFloat`. It is typed as `AnyHashable` instead, so the `==` compares a `CGFloat` with an `AnyHashable(Double)`, which are never equal.
- **Solution / Workaround:** Give the literal side an explicit type, e.g. `#expect(x.cgFloatRatio == CGFloat(16.0 / 9.0))` (or bind it to a typed `let` first).

---

### Swift `String(Double)` and dictionary key order don't match JavaScript

- **Affected Area:** `packages/swift` (`SlopURLBuilder`, `SlopVariables`, `SlopMetadata`, `interpolatePrompt`)
- **Symptoms / Error:** Swift-built URLs differ from `@slopmachine/core` for some inputs (busting CDN caches): `1e-7` becomes `1e-07`, `0.00001` becomes `1e-05`, `1e19` becomes `1e+19`, `2**60` prints all 19 exact digits, and keys like `"2"` or `"10"` stay where they were inserted.
- **Root Cause:** Swift's `Double.description` uses different layout rules from ECMAScript `Number::toString` (two-digit exponents, exponent notation from `1e16` and below `1e-4`), and converting whole doubles through `Int` prints exact digits where JS prints the shortest round-trip digits padded with zeros. JavaScript objects also enumerate integer-like keys (`"0"`–`"4294967294"`, no leading zeros) first in ascending numeric order, before all other keys in insertion order. Because `canonicalJson` builds sorted objects, core's URLs end up with integer-like keys first (numerically) and the rest sorted by UTF-16 code units; Swift's `canonicalJSONOrder` reproduces that, and must compare keys by `utf16` rather than `String` `<`, which orders some non-ASCII keys differently.
- **Solution / Workaround:** Format numbers only through `formatJSNumber` / `serializeNumber` in `SlopURLBuilder.swift` (never `String(double)`), and keep `jsPropertyOrder` applied in every `SlopVariables`/`SlopMetadata` initializer. `URLStabilityTests.swift` pins cases generated with node from the built core; regenerate them from `packages/core/dist/index.mjs` if you add more.

---

### Keep CLI / Node built-ins out of `packages/core/src/index.ts`, and keep `src/cli.ts` side-effect free

- **Affected Area:** `packages/core` (`src/cli.ts`, `src/bin.ts`, `tsup.config.ts`, `package.json` `bin`)
- **Symptoms / Error:** Importing `node:fs` or `node:path` in `src/index.ts` breaks browser builds in VitePress, React, and Svelte demos. Using `import.meta.url` in CLI code triggers a `tsup` `[empty-import-meta]` warning on the CJS build. An earlier version auto-ran the CLI when `process.argv[1]` was named `cli.*`, so any user script called `cli.js` that imported the module started the onboarding flow.
- **Root Cause:** `src/index.ts` is imported directly by client-side browser bundles. "Is this the main module?" checks based on file names are unreliable once code is bundled or imported by someone else.
- **Solution / Workaround:** Keep all Node-specific CLI logic in `src/cli.ts`, with no top-level side effects. The executable is `src/bin.ts` (shebang plus `runCli()`), built to `dist/bin.js` and exposed only as the `slopmachine` bin. `cli.ts` is not a package export and gets no `.d.ts` (`dts.entry` is `src/index.ts` only). Keep `shims: true` in `packages/core/tsup.config.ts`, and keep the `onSuccess` copy of `skills/slopmachine` into `dist/skills/slopmachine` so the bin can find the bundled skill when installed from npm.

---

### CLI `--symlink` must never delete real files

- **Affected Area:** `packages/core` (`installSkillFiles` / `planSkillInstall` in `src/cli.ts`)
- **Symptoms / Error:** `npx @slopmachine/core init --symlink --skills-dir src` deleted the user's `src/` directory and replaced it with a symlink. Separately, symlinks created by `npx` pointed into `~/.npm/_npx/...` and broke when the npx cache was cleared.
- **Root Cause:** The installer called `fs.rmSync(dest, { recursive: true, force: true })` before linking, `--skills-dir` wasn't confined to the project, and the npx cache is temporary.
- **Solution / Workaround:** Check targets with `fs.lstatSync` before doing anything (including before the browser handshake): only an existing symlink may be removed, and anything else makes the CLI refuse with an error. `--skills-dir` must resolve (also after `realpath`) to a subdirectory of the project. `--symlink` is refused when the bundled skill lives in an `_npx` cache directory. In copy mode, unlink a previous symlink first instead of copying through it into the package.

---

### Svelte 5 `.svelte.ts` modules built with `@sveltejs/package`

- **Affected Area:** `packages/svelte` (`createSlopPipeline.svelte.ts`, `src/index.ts`, Vitest tests)
- **Symptoms / Error:** Re-exporting a `.svelte.ts` module from `src/index.ts` without the `.svelte.js` extension produces `from "./module.svelte"` in `dist/index.js` while the emitted file is `dist/module.svelte.js`. In addition, calling `$effect` in a Vitest environment without `resolve.conditions: ["browser"]` compiles `$effect` to a server no-op (`$.noop`), and mutating `$state` or reading it to notify store subscribers inside `$effect` without `untrack` registers those `$state` fields as dependencies of the effect itself.
- **Root Cause:** `@sveltejs/package` strips `.ts` from `.svelte.ts` to emit `.svelte.js`, Vite resolves `svelte` to its SSR bundle unless `"browser"` is in `resolve.conditions`, and Svelte 5 tracks all `$state` reads during synchronous `$effect` execution.
- **Solution / Workaround:** Re-export `.svelte.ts` modules using the `.svelte.js` specifier in `src/index.ts`, wrap side-effectful state mutations/notifications inside `$effect` with `untrack(() => ...)`, fall back to direct execution when `$effect` does not run synchronously on initialization, and configure `resolve: { conditions: ["browser"] }` in `packages/svelte/vitest.config.ts`.

---

### Svelte `.svelte.ts` fallbacks that run outside `$effect` also run during SSR

- **Affected Area:** `packages/svelte` (`createSlopPipeline.svelte.ts`), Vitest tests
- **Symptoms / Error:** A pipeline POST fires once while server-rendering and again on hydration. Separately, a test that only reassigns a plain variable and calls `refetch()` passes without exercising reactivity at all.
- **Root Cause:** In server output `$effect` compiles to a no-op, so any "effect didn't run yet, so run it now" fallback executes on the server. Runes (`$state`, `$effect.root`) only compile in files named `*.svelte.ts` / `*.svelte.test.ts`; a plain `.test.ts` can't drive real reactive state.
- **Solution / Workaround:** Guard client-only work with `typeof window !== "undefined"` (keep `isLoading` at its initial value so SSR markup matches the first client render). Put rune-based tests in `*.svelte.test.ts`, create the store inside `$effect.root(...)`, change `$state` and call `flushSync()` to run effects, and call the root's cleanup to simulate unmount. For SSR, a test file with `// @vitest-environment node` is transformed for SSR, so `.svelte.ts` modules are compiled with `generate: "server"`.

### Root-hoisted `vite` can lag behind the workspaces' Vite major

- **Affected Area:** root `package.json`, `packages/svelte` and `packages/core` tests (vitest), `@sveltejs/vite-plugin-svelte`
- **Symptoms / Error:** After bumping to `@sveltejs/vite-plugin-svelte` 7 (which needs Vite 8), `npm ls vite` still shows `vite@7.x` at the repo root. Vitest in `packages/svelte` resolves that root copy, so the Svelte plugin would run on a Vite major it doesn't support, while the plugin itself gets a nested Vite 8.
- **Root Cause:** `packages/svelte` and `packages/core` don't depend on `vite` directly; they get it through `vitest` (which accepts Vite 6–8). npm picked Vite 7 for the hoisted slot because other packages (`@tailwindcss/vite`, `vitefu`) also accept 7, and the workspaces that pin `vite@^8` got it deduped below them.
- **Solution / Workaround:** The root `package.json` lists `vite` as a devDependency, matching the workspaces' range, so the hoisted copy is always the current major. Bump it together with the workspace `vite` ranges, and check `npm ls vite` afterwards: only `vite@8.x` (plus VitePress's own Vite 5) should appear.

---

### CLI sign-in tokens expire; agents should read them through `token`
- **Issue / Pitfall:** An access token from `npx @slopmachine/core login`, pasted into `SLOPMACHINE_API_KEY`, stops working after 7 days. Refreshing it also revokes the previous access token, so refreshing on every call would break agents that are already running with the old one.
- **Affected Area:** `packages/core` CLI (`src/cli.ts`).
- **Root Cause:** Device-flow sign-in issues the same OAuth tokens as Slop Machine's browser connectors: a 7-day access token and a refresh token that rotates on every use.
- **Solution / Workaround:** `login` stores the tokens in `~/.config/slopmachine/credentials.json` (0600) and `token` refreshes only when less than a day is left. Document `export SLOPMACHINE_API_KEY="$(npx @slopmachine/core token)"` rather than printing the token. CI should use a team service-account key (`--api-key` / `SLOPMACHINE_API_KEY`) instead.

### Antigravity plugin install fails on a symlinked skill

- **Affected Area:** `plugins/slopmachine`, `skills/slopmachine`, `scripts/sync-plugin.mjs`
- **Symptoms / Error:** `agy plugin validate --strict` passes, but `agy plugin install` fails with `failed to copy plugin: symlink …/plugins/slopmachine/skills points outside …/plugins/slopmachine`.
- **Root Cause:** The installer copies the plugin folder and refuses symlinks that leave it; the validator does not check this. The plugin also can't live at the repo root, because the loader warns about the repo's own `AGENTS.md` (plugins only load rules from `rules/`), which fails `--strict`.
- **Solution / Workaround:** Keep a real copy of the skill in `plugins/slopmachine/skills/slopmachine`. Edit `skills/slopmachine` only, then run `npm run sync-plugin` (also run by `npm run build` and `version-packages`, and checked in CI by `npm run check:plugin`), which copies the skill and sets the plugin version to `@slopmachine/core`'s.

---

### Builds fail with `ERR_REQUIRE_ESM` on an older Node

- **Affected Area:** every `tsup` build (`packages/core`, `packages/react`, `packages/demo-shared`), root `npm run build` / `npm test`
- **Symptoms / Error:** `npm run build:packages` fails in every workspace with `Error [ERR_REQUIRE_ESM]: require() of ES Module …/node_modules/cac/dist/index.js from …/node_modules/tsup/dist/… not supported`, and tests then fail because `dist/` is missing.
- **Root Cause:** The toolchain assumes Node 24 (what CI runs). `tsup` `require()`s the ESM-only `cac`, which only works on Node versions with `require(esm)` support (22.12+). A shell that resolves an older Node first (e.g. an nvm default of 22.4) breaks every build. Running `npm ci` under that Node doesn't help.
- **Solution / Workaround:** Use Node 24 (`node --version`), e.g. `nvm use 24` or put a Node 24 install first on `PATH`, then `npm ci` and `npm run build:packages` again.

---

### MCP Registry publish fails or is skipped

- **Affected Area:** `server.json`, `.github/workflows/mcp-registry.yml`
- **Symptoms / Error:** A PR fails with `server.json changed but version … is already in the MCP Registry`. Or `mcp-publisher login dns` fails with an invalid key or seed length.
- **Root Cause:** Published registry versions can't be changed, so any edit to `server.json` needs a new `version`. `mcp-publisher` reads the private key as 64-character hex (the Ed25519 seed), not PEM, and checks it against the `v=MCPv1; k=ed25519; p=…` TXT record at the apex of `slopmachine.dev`.
- **Solution / Workaround:** Bump `version` in `server.json` with the change; the push to `main` then publishes it. For key errors, re-derive the hex from the PEM (`BUILDING.md` › MCP Registry), check `dig TXT slopmachine.dev @ns1.livedns.co.uk +short` shows the matching public key, and reset `MCP_PRIVATE_KEY` on the `mcp-registry-publish` environment.

---

### Swift CI job fails with "The job was not acquired by Runner"

- **Affected Area:** `.github/workflows/ci.yml` › `Swift Package Tests (macOS)`
- **Symptoms / Error:** After about 15 minutes the job fails with `The job was not acquired by Runner of type hosted even after multiple attempts`, with a note that macOS arm64 runners are short on capacity. No step ran.
- **Root Cause:** GitHub's hosted macOS capacity, not the code.
- **Solution / Workaround:** The job now runs only when `Package.swift`, `Package.resolved`, `packages/swift/**` or `ci.yml` change (the `changes` job decides this), so most PRs skip it. When it does run and isn't picked up, re-run the failed job (`gh run rerun <run-id> --failed`).

---

### Browsers and `WKWebView` block external `<image href="https://...">` layers inside `<img>` tags

- **Affected Area:** `packages/core` (`hasExternalSvgResources`, `sanitizeSvgMarkup`, `prepareInlineSvgMarkup`), `packages/react` (`SlopVector.tsx`), `packages/svelte` (`SlopVector.svelte`), `packages/swift` (`SlopVector.swift`)
- **Symptoms / Error:** Hybrid layered SVGs (with externalized Cloud Storage raster layers `<image href="https://...">` or Google Fonts `@import`) render only the `<text>` elements with blank/missing raster layers when displayed in `<img src="...">` or `<img src="data:image/svg+xml;base64,...">`.
- **Root Cause:** Browsers and WebKit enforce a strict privacy/security sandbox on SVGs loaded as an `<img>` resource: external network subresources inside the SVG are never fetched.
- **Solution / Workaround:** When an SVG contains external `https://` `<image>`/`<feImage>`/`@import` references, sanitize it (`sanitizeSvgMarkup` via lazy `DOMPurify(window)` in web SDKs, `sanitizeSvgMarkupForWebView` in Swift with `allowsContentJavaScript = false` and `https://slopmachine.dev` `baseURL`) and render it as a standalone document: a sandboxed `<iframe sandbox srcdoc>` built by `buildSandboxedSvgDocument` on the web, or the JS-disabled `WKWebView` in Swift. Fall back to `<img>` when CORS or non-SVG content prevents this.

---

### Never inject generated SVG markup straight into the host page

- **Affected Area:** `packages/react` (`SlopVector.tsx`), `packages/svelte` (`SlopVector.svelte`), `packages/core` (`buildSandboxedSvgDocument`)
- **Symptoms / Error:** With layered SVGs rendered via `innerHTML` / `{@html}`, a generated `<style>` (e.g. `.cls-1{fill:#fff}`, `text{...}`) restyles the rest of the page, and two vectors on one page that both use `id="clip0"` show the wrong clip paths, gradients or filters, because `url(#clip0)` resolves to the first match in the document.
- **Root Cause:** Inline SVG shares the host document: its `<style>` rules are global and its `id`s share one namespace. Shadow DOM isn't enough, because Chrome ignores `@font-face` (from `@import`ed fonts) declared inside a shadow root.
- **Solution / Workaround:** Render layered SVGs inside `<iframe sandbox="" srcdoc={buildSandboxedSvgDocument(svg)}>`. Give the iframe `color-scheme: normal`, or browsers paint an opaque backdrop behind it on dark-scheme pages, and `pointer-events: none` / `tabindex="-1"` so it behaves like an `<img>`. Put `role="img"` and `aria-label` on the wrapper and `aria-hidden` on the iframe.

---

### `svelte-check` fails with `SvelteCheckTs7Error: No Svelte file is part of the TypeScript program`

- **Affected Area:** `packages/svelte`, `apps/demo-svelte`
- **Symptoms / Error:** After moving to TypeScript 7, `svelte-check` reports the error above, plus `TS2307: Cannot find module './SlopImage.svelte'`.
- **Root Cause:** TypeScript 7 reads `.svelte` files only through a content mapper registered in the tsconfig.
- **Solution / Workaround:** Install `@sveltejs/ts-content-mapper` as a dev dependency and add `"contentMappers": [{ "package": "@sveltejs/ts-content-mapper", "include": ["src/**/*"] }]` at the top level of the tsconfig that includes the Svelte files. The root `typescript` stays on 6.0 because `typescript-eslint` doesn't support 7 yet.

---

### VitePress 1 holds `vite` at a vulnerable 5.x version

- **Affected Area:** `apps/docs`, root `package.json` (`overrides`)
- **Symptoms / Error:** Dependabot fails with `security_update_not_possible` for `vite` ("The latest possible version that can be installed is 5.4.21"), and `npm audit` reports `vite` and `esbuild` under `node_modules/vitepress`.
- **Root Cause:** `vitepress@1.6.4` depends on `vite@^5.4.14`, and the security fixes only exist from `vite` 6.4.6. VitePress 2, which uses `vite` 8, is still in alpha.
- **Solution / Workaround:** The root `overrides` entry gives VitePress alone `vite@^6.4.6`, which its `@vitejs/plugin-vue` 5 supports. VitePress 1 doesn't officially support `vite` 6, so run `npm run docs:build` after bumping either one. Remove the override once the docs move to a stable VitePress 2.
