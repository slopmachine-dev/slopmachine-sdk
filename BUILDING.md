# Slop Machine SDK

## Getting Started

To run the demo apps or work on this monorepo locally, you must first install dependencies and build the core packages. Building the packages is required after any changes, when running the apps.

```bash
npm install
npm run build
```

## Tests & Type Checks

Unit tests (Vitest) live in `packages/core/test`. Type checks cover all three packages (`tsc` for core and React, `svelte-check` for Svelte). CI runs both after the build:

```bash
npm run build:packages   # React/Svelte type-check against core's built .d.ts
npm run typecheck
npm test
```

## React Demo

```bash
npm run dev:react
```

## Svelte Demo

```bash
npm run dev:svelte
```

## Documentation (VitePress)

To preview the VitePress documentation locally, you can run the development server or compile the production build:

### 1. Development Mode (Hot Reloading)

This starts the VitePress development server with active file-watching and hot-reloading:

```bash
npm run docs:dev
```

Once started, open your browser and navigate to `http://localhost:5173`.

### 2. Production Build & Local Preview

To build the static production bundle and preview it locally as it would render in production:

```bash
# Build the documentation static assets
npm run docs:build

# Preview the built site locally
npm run serve --workspace=apps/docs
```

## Versioning & Changesets

We mandate the use of [Changesets](https://github.com/changesets/changesets) for managing package versioning, changelog entries, and releases across this monorepo.

### 1. Adding a Changeset

Whenever you make changes to packages in `packages/`:

```bash
npm run changeset
```

Follow the prompts to select the affected packages, choose the bump level (`major`, `minor`, `patch`), and write a concise description of the changes. Commit the generated markdown file in `.changeset/` along with your PR.

> **Note:** Pull request CI runs `npx changeset status --since=origin/main` and fails if a publishable package (`packages/core`, `packages/react`, `packages/svelte`) changed without a changeset in that PR. Changes that only touch docs, demos, CI or root files don't need one. If a package change shouldn't trigger a release (e.g. tests or dev tooling), add an empty changeset with `npx changeset add --empty`.

### 2. Recording Changes in `.poetics/`

`.poetics/` records why each TypeScript, React, Svelte and Swift function, component and type changed. After changing code in `packages/` or `apps/`, record it and commit the result with your change:

```bash
npx --no-install poetics index --write --since origin/main --rationale "<why you made the change>"
npx --no-install poetics verify --since origin/main
```

> **Note:** Pull request CI runs `poetics verify` and fails if code changed without being recorded. Its warnings don't fail CI. Install dependencies with `npm ci` first, or types can be recorded wrongly. Docs, tests and dependency bumps need no record, and neither do the version bumps the release workflow makes.

To run only the tests a change needs, build the packages first, then:

```bash
npx --no-install poetics test --since origin/main
```

It runs `npm test` for a change to TypeScript, React or Svelte code, and `swift test`, which needs a Mac, for a change to Swift code. A change to a file neither owns, such as `package.json`, runs both; add `--list` to see what it would run.

### 3. Versioning and Releases

Releases are fully automated by the **Release & Publish Packages** workflow on every push to `main`:

1. If changesets are pending, it runs `npm run version-packages` (bumps the fixed `@slopmachine/*` group, writes changelogs, syncs `@version` tags), then commits and pushes a `chore(release): …` commit to `main`. If that push fails (e.g. `main` moved), the run stops before publishing; the changesets stay pending for the next run.
2. It builds the packages and runs `changeset publish`, which publishes only versions not yet on npm, then pushes the release tags. When nothing is new this is a no-op.

Because publishing only happens after the version bump is on `main`, npm can never get ahead of git. If a publish fails, re-run the workflow (or use **Run workflow** / `workflow_dispatch`); it will publish whatever versions are still missing from npm.

Changesets is the only supported way to version packages. Don't edit package versions by hand.

#### Manual Release (if needed)

If you need to cut a release locally:

```bash
# 1. Consume changesets and bump versions (also runs scripts/sync-version.mjs)
npm run version-packages

# 2. Commit and push the version bump to main first, then build and publish
npm run release
```

## MCP Registry (`server.json`)

`server.json` at the repo root lists the hosted MCP server (`https://slopmachine.dev/api/mcp`) in the [MCP Registry](https://registry.modelcontextprotocol.io) as `dev.slopmachine/slopmachine`. The `dev.slopmachine` namespace is proven by a DNS TXT record on `slopmachine.dev`, so the name matches the server's domain.

Each published `version` is permanent: bump it before republishing (for example after changing the description or icon).

### First publish (one-off setup)

```bash
brew install mcp-publisher openssl@3

# Ed25519 key pair (macOS's LibreSSL can't generate Ed25519 keys, so use OpenSSL 3)
OPENSSL=/opt/homebrew/opt/openssl@3/bin/openssl   # /usr/local/opt/openssl@3/bin/openssl on Intel
$OPENSSL genpkey -algorithm Ed25519 -out mcp-registry-key.pem
$OPENSSL pkey -in mcp-registry-key.pem -pubout -outform DER | tail -c 32 | base64
```

Add a TXT record at the apex of `slopmachine.dev` with the printed public key, and check it with `dig TXT slopmachine.dev +short`:

```text
v=MCPv1; k=ed25519; p=<public key>
```

`mcp-publisher` takes the private key as hex, not PEM. Derive the hex file once (readable only by you):

```bash
(umask 077; $OPENSSL pkey -in mcp-registry-key.pem -noout -text | sed -n '/priv:/,/pub:/p' | sed '1d;$d' | tr -d ' :\n' > mcp-registry-key.hex)
```

Keep both key files out of the repo (store them in the team password manager).

### Publish (automatic)

`.github/workflows/mcp-registry.yml` keeps the registry in step with `server.json`:

- **Pull requests** that touch `server.json` run `mcp-publisher validate`. They fail if `server.json` changed but its `version` is already published, so remember to bump it.
- **Pushes to `main`** publish the version if the registry doesn't have it yet. The job runs in the `mcp-registry-publish` environment, which only `main` can deploy to. That environment holds `MCP_PRIVATE_KEY`, the hex key above. Run the workflow by hand (`workflow_dispatch`) to retry a failed publish.

The workflow pins `mcp-publisher` (`MCP_PUBLISHER_VERSION`) and verifies its Sigstore signature before running it.

To rotate the key: generate a new pair, add the new TXT record (keep the old one until the next publish works), then replace the secret:

```bash
gh secret set MCP_PRIVATE_KEY --env mcp-registry-publish < mcp-registry-key.hex
```

### Publish by hand

```bash
mcp-publisher validate
mcp-publisher login dns --domain=slopmachine.dev --private-key-file=mcp-registry-key.hex
mcp-publisher publish
curl "https://registry.modelcontextprotocol.io/v0/servers?search=dev.slopmachine/slopmachine"
```
