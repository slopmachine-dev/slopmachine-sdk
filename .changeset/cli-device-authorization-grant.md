---
"@slopmachine/core": minor
---

CLI sign-in now uses the OAuth device authorization grant (RFC 8628) instead of the `/api/auth/agent-handshake` endpoints, which the server never shipped, so `npx @slopmachine/core init` / `login` works again, including over SSH and on machines without a browser. The CLI prints `https://slopmachine.dev/device` and a code, polls `/oauth/token`, and stores the sign-in (access and rotating refresh token) in `~/.config/slopmachine/credentials.json` (mode 0600). The new `npx @slopmachine/core token` command prints a valid access token and refreshes it when it is within a day of expiry: `export SLOPMACHINE_API_KEY="$(npx @slopmachine/core token)"`. The Agent Skill and docs now describe the device flow for agents.
