# Slop Machine plugin for Antigravity

Build and run multi-step AI media pipelines in [Slop Machine](https://slopmachine.dev) from Antigravity: create workspaces (silos), author pipelines that generate images, video, audio, speech, music and text, execute runs, review results and keep an eye on Fuel.

The plugin bundles:

- **The Slop Machine MCP server** (`https://slopmachine.dev/api/mcp`, Streamable HTTP). It signs in with your Google account through OAuth the first time a tool runs, so there is no API key to copy. Antigravity registers its own client automatically (dynamic client registration).
- **The `slopmachine` skill** ([`skills/slopmachine/SKILL.md`](skills/slopmachine/SKILL.md)), which teaches the agent how pipelines, steps, buckets and Fuel work.

## Install

```bash
agy plugin install https://github.com/slopmachine-dev/slopmachine-sdk/tree/main/plugins/slopmachine
```

Then ask the agent something like "List my Slop Machine workspaces and how much Fuel I have left". The first tool call opens the Slop Machine consent page; approve it and the agent continues.

New accounts get a default workspace and free starter Fuel. Disconnect the plugin at any time from **Account → Connected Apps & Keys** on slopmachine.dev.

## Without the plugin

Add the server on its own:

```bash
agy mcp add --transport http slopmachine https://slopmachine.dev/api/mcp
```

## Support

- Docs: <https://slopmachine.dev/llms.txt>
- Email: support@slopmachine.dev
- Issues: <https://github.com/slopmachine-dev/slopmachine-sdk/issues>
