import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  browserCommandFor,
  buildMcpServerEntry,
  buildRegistrationCommands,
  configureWorkspaceMcp,
  credentialsPath,
  DEVICE_CODE_GRANT,
  getStoredAccessToken,
  installSkillFiles,
  isInNpxCache,
  parseCliArgs,
  pollDeviceToken,
  readCliVersion,
  readCredentials,
  resolveBundledSkillDir,
  runCli,
  startDeviceAuthorization,
  validateVerificationUri,
  writeCredentials,
} from "../src/cli";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function oauthError(error: string, status = 400): Response {
  return jsonResponse({ error, error_description: error }, status);
}

function formOf(init?: RequestInit): URLSearchParams {
  return new URLSearchParams(String(init?.body ?? ""));
}

/**
 * Fake Slop Machine OAuth server: registration, device authorization, and a
 * token endpoint that answers `tokenResponses` in order (the last repeats).
 */
function deviceFetch(
  options: {
    verificationUriComplete?: string | null;
    tokenResponses?: Array<() => Response>;
  } = {},
) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const tokenResponses = options.tokenResponses ?? [
    () => oauthError("authorization_pending"),
    () =>
      jsonResponse({
        access_token: "slop_live_oauth_access",
        token_type: "Bearer",
        expires_in: 604800,
        refresh_token: "mcp_rt_refresh",
      }),
  ];
  let tokenCalls = 0;
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    if (url.endsWith("/oauth/register")) {
      return jsonResponse({ client_id: "mcpc_cli" }, 201);
    }
    if (url.endsWith("/oauth/device_authorization")) {
      return jsonResponse({
        device_code: "mcp_dc_device",
        user_code: "BCDF-GHJK",
        verification_uri: "https://slopmachine.dev/device",
        ...(options.verificationUriComplete === null
          ? {}
          : {
              verification_uri_complete:
                options.verificationUriComplete ??
                "https://slopmachine.dev/device?user_code=BCDF-GHJK",
            }),
        expires_in: 600,
        interval: 5,
      });
    }
    if (url.endsWith("/oauth/token")) {
      const next =
        tokenResponses[Math.min(tokenCalls, tokenResponses.length - 1)];
      tokenCalls += 1;
      return next();
    }
    return jsonResponse({ error: "not_found" }, 404);
  });
  return { fn, calls };
}

describe("Slop Machine CLI", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "slopmachine-cli-test-")),
    );
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  describe("module import", () => {
    it("has no side effects: importing cli does not run the CLI", async () => {
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const err = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.resetModules();
      await import("../src/cli");
      expect(log).not.toHaveBeenCalled();
      expect(err).not.toHaveBeenCalled();
    });
  });

  describe("parseCliArgs", () => {
    it("defaults to init command", () => {
      const parsed = parseCliArgs([], tempDir, {});
      expect(parsed).toEqual({
        command: "init",
        apiKey: undefined,
        agentName: "Slop Machine CLI",
        symlink: false,
        skipSkill: false,
        skipMcp: false,
        cwd: tempDir,
      });
      expect(parsed).not.toHaveProperty("baseUrl");
    });

    it("parses login command, --api-key, --client, and flags", () => {
      const parsed = parseCliArgs(
        [
          "login",
          "--api-key",
          "slop_live_abc123",
          "--client=cursor",
          "--agent-name",
          "My Agent",
          "--symlink",
          "--no-skill",
        ],
        tempDir,
        {},
      );
      expect(parsed.command).toBe("login");
      expect(parsed.apiKey).toBe("slop_live_abc123");
      expect(parsed.client).toBe("cursor");
      expect(parsed.agentName).toBe("My Agent");
      expect(parsed.symlink).toBe(true);
      expect(parsed.skipSkill).toBe(true);
    });

    it("parses the token command", () => {
      expect(parseCliArgs(["token"], tempDir, {}).command).toBe("token");
    });

    it("reads SLOPMACHINE_API_KEY from environment when --api-key is omitted", () => {
      const parsed = parseCliArgs(["init"], tempDir, {
        SLOPMACHINE_API_KEY: "slop_live_from_env",
      });
      expect(parsed.apiKey).toBe("slop_live_from_env");
    });

    it("ignores SLOPMACHINE_BASE_URL", () => {
      const parsed = parseCliArgs(["init"], tempDir, {
        SLOPMACHINE_BASE_URL: "https://evil.example",
      });
      expect(JSON.stringify(parsed)).not.toContain("evil.example");
    });

    it("handles --help and --version flags", () => {
      expect(parseCliArgs(["--help"], tempDir, {}).command).toBe("help");
      expect(parseCliArgs(["-v"], tempDir, {}).command).toBe("version");
    });

    it("throws on unknown commands, flags, or invalid --client values", () => {
      expect(() => parseCliArgs(["deploy"], tempDir, {})).toThrow(
        /Unknown command "deploy"/,
      );
      expect(() =>
        parseCliArgs(["init", "--client", "unknown"], tempDir, {}),
      ).toThrow(/--client must be one of/);
      expect(() =>
        parseCliArgs(["init", "--client", "claude-desktop"], tempDir, {}),
      ).toThrow(/--client must be one of/);
      expect(() =>
        parseCliArgs(["init", "--base-url", "https://x.dev"], tempDir, {}),
      ).toThrow(/Unknown option "--base-url"/);
      expect(() =>
        parseCliArgs(["init", "--base-url=https://x.dev"], tempDir, {}),
      ).toThrow(/Unknown option "--base-url"/);
      expect(() => parseCliArgs(["init", "--symlnk"], tempDir, {})).toThrow(
        /Unknown option "--symlnk"/,
      );
      expect(() => parseCliArgs(["init", "extra"], tempDir, {})).toThrow(
        /Unexpected argument "extra"/,
      );
      expect(() => parseCliArgs(["--api-key"], tempDir, {})).toThrow(
        /--api-key requires a value/,
      );
    });
  });

  describe("version", () => {
    it("reads the version from @slopmachine/core's package.json", async () => {
      const pkg = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8"),
      );
      expect(readCliVersion()).toBe(pkg.version);

      const logs: string[] = [];
      const res = await runCli(["--version"], { stdout: (m) => logs.push(m) });
      expect(res.exitCode).toBe(0);
      expect(logs).toEqual([pkg.version]);
    });
  });

  describe("device authorization grant", () => {
    it("registers a device-only client and starts sign-in on the canonical API", async () => {
      const { fn, calls } = deviceFetch();
      const device = await startDeviceAuthorization({
        agentName: "Cursor Agent",
        fetchImpl: fn as any,
      });
      expect(device).toEqual({
        clientId: "mcpc_cli",
        deviceCode: "mcp_dc_device",
        userCode: "BCDF-GHJK",
        verificationUri: "https://slopmachine.dev/device?user_code=BCDF-GHJK",
        expiresIn: 600,
        interval: 5,
      });
      expect(calls.map((c) => c.url)).toEqual([
        "https://slopmachine.dev/oauth/register",
        "https://slopmachine.dev/oauth/device_authorization",
      ]);
      expect(JSON.parse(String(calls[0].init?.body))).toEqual({
        client_name: "Cursor Agent",
        grant_types: [DEVICE_CODE_GRANT, "refresh_token"],
        token_endpoint_auth_method: "none",
      });
      expect(formOf(calls[1].init).get("client_id")).toBe("mcpc_cli");
    });

    it("falls back to verification_uri when no complete URI is sent", async () => {
      const { fn } = deviceFetch({ verificationUriComplete: null });
      const device = await startDeviceAuthorization({ fetchImpl: fn as any });
      expect(device.verificationUri).toBe("https://slopmachine.dev/device");
    });

    it.each([
      "http://slopmachine.dev/device",
      "https://evil.example/device",
      "https://slopmachine.dev.evil.example/device",
      "https://slopmachine.dev:8443/device",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "not a url",
    ])("rejects server-supplied verification URL %s", async (uri) => {
      const { fn } = deviceFetch({ verificationUriComplete: uri });
      await expect(
        startDeviceAuthorization({ fetchImpl: fn as any }),
      ).rejects.toThrow(/verification URL/);
    });

    it("polls through authorization_pending and slow_down at the server's interval", async () => {
      const sleeps: number[] = [];
      const { fn, calls } = deviceFetch({
        tokenResponses: [
          () => oauthError("authorization_pending"),
          () => oauthError("slow_down"),
          () =>
            jsonResponse({ access_token: "slop_live_tok", expires_in: 60 }),
        ],
      });
      const tokens = await pollDeviceToken({
        clientId: "mcpc_cli",
        deviceCode: "mcp_dc_device",
        interval: 5,
        expiresIn: 600,
        fetchImpl: fn as any,
        sleepImpl: async (ms) => {
          sleeps.push(ms);
        },
      });
      expect(tokens).toEqual({
        accessToken: "slop_live_tok",
        refreshToken: null,
        expiresIn: 60,
      });
      expect(sleeps).toEqual([5000, 5000, 10000]);
      const form = formOf(calls[0].init);
      expect(form.get("grant_type")).toBe(DEVICE_CODE_GRANT);
      expect(form.get("device_code")).toBe("mcp_dc_device");
      expect(form.get("client_id")).toBe("mcpc_cli");
    });

    it.each([
      ["access_denied", /denied in the browser/],
      ["expired_token", /expired before it was approved/],
      ["invalid_grant", /Sign-in failed/],
    ])("stops on %s", async (error, message) => {
      const { fn } = deviceFetch({ tokenResponses: [() => oauthError(error)] });
      await expect(
        pollDeviceToken({
          clientId: "c",
          deviceCode: "d",
          fetchImpl: fn as any,
          sleepImpl: async () => {},
        }),
      ).rejects.toThrow(message);
    });

    it("gives up when the device code expires", async () => {
      let t = 0;
      const { fn } = deviceFetch({
        tokenResponses: [() => oauthError("authorization_pending")],
      });
      await expect(
        pollDeviceToken({
          clientId: "c",
          deviceCode: "d",
          interval: 5,
          expiresIn: 12,
          fetchImpl: fn as any,
          sleepImpl: async (ms) => {
            t += ms;
          },
          now: () => t,
        }),
      ).rejects.toThrow(/Timed out/);
      expect(fn).toHaveBeenCalledTimes(3);
    });
  });

  describe("stored credentials & token command", () => {
    const env = () => ({ XDG_CONFIG_HOME: path.join(tempDir, "config") });
    const now = new Date("2026-12-08T12:00:00.000Z");

    it("stores credentials readable only by the user", () => {
      const file = writeCredentials(
        {
          clientId: "mcpc_cli",
          accessToken: "slop_live_a",
          accessTokenExpiresAt: "2026-12-15T12:00:00.000Z",
          refreshToken: "mcp_rt_a",
        },
        env(),
      );
      expect(file).toBe(path.join(tempDir, "config", "slopmachine", "credentials.json"));
      expect(credentialsPath(env())).toBe(file);
      if (process.platform !== "win32") {
        expect(fs.statSync(file).mode & 0o777).toBe(0o600);
      }
      expect(readCredentials(env())?.refreshToken).toBe("mcp_rt_a");
      expect(credentialsPath({ HOME: "/home/u" })).toBe(
        "/home/u/.config/slopmachine/credentials.json",
      );
    });

    it("returns the stored token while it has more than a day left", async () => {
      writeCredentials(
        {
          clientId: "mcpc_cli",
          accessToken: "slop_live_fresh",
          accessTokenExpiresAt: "2026-12-10T12:00:00.000Z",
          refreshToken: "mcp_rt_a",
        },
        env(),
      );
      const fetchMock = vi.fn();
      const logs: string[] = [];
      const res = await runCli(["token"], {
        env: env(),
        fetch: fetchMock as any,
        now: () => now,
        stdout: (m) => logs.push(m),
      });
      expect(res.exitCode).toBe(0);
      expect(logs).toEqual(["slop_live_fresh"]);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("refreshes and saves rotated tokens when the access token is about to expire", async () => {
      writeCredentials(
        {
          clientId: "mcpc_cli",
          accessToken: "slop_live_old",
          accessTokenExpiresAt: "2026-12-08T18:00:00.000Z",
          refreshToken: "mcp_rt_old",
        },
        env(),
      );
      const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
        const form = formOf(init);
        expect(form.get("grant_type")).toBe("refresh_token");
        expect(form.get("refresh_token")).toBe("mcp_rt_old");
        return jsonResponse({
          access_token: "slop_live_new",
          expires_in: 604800,
          refresh_token: "mcp_rt_new",
        });
      });
      const token = await getStoredAccessToken({
        env: env(),
        fetchImpl: fetchMock as any,
        now: () => now,
      });
      expect(token).toBe("slop_live_new");
      expect(readCredentials(env())).toEqual({
        clientId: "mcpc_cli",
        accessToken: "slop_live_new",
        accessTokenExpiresAt: "2026-12-15T12:00:00.000Z",
        refreshToken: "mcp_rt_new",
      });
    });

    it("asks to sign in again when not signed in or the grant was revoked", async () => {
      await expect(getStoredAccessToken({ env: env() })).rejects.toThrow(
        /Not signed in/,
      );
      writeCredentials(
        {
          clientId: "mcpc_cli",
          accessToken: "slop_live_old",
          accessTokenExpiresAt: "2026-12-08T11:00:00.000Z",
          refreshToken: "mcp_rt_old",
        },
        env(),
      );
      const logs: string[] = [];
      const res = await runCli(["token"], {
        env: env(),
        fetch: (async () => oauthError("invalid_grant")) as any,
        now: () => now,
        stdout: (m) => logs.push(m),
        stderr: (m) => logs.push(m),
      });
      expect(res.exitCode).toBe(1);
      expect(logs.join("\n")).toMatch(/login` again/);
    });
  });

  describe("validateVerificationUri & browserCommandFor", () => {
    it("accepts canonical https URLs", () => {
      expect(
        validateVerificationUri("https://slopmachine.dev/connect?code=A-1"),
      ).toBe("https://slopmachine.dev/connect?code=A-1");
    });

    it("never routes the URL through a shell on Windows", () => {
      const url = "https://slopmachine.dev/connect?code=A&b=1";
      const [cmd, args] = browserCommandFor("win32", url);
      expect(cmd).toBe("rundll32");
      expect(args).toEqual(["url.dll,FileProtocolHandler", url]);
      expect(browserCommandFor("darwin", url)).toEqual(["open", [url]]);
      expect(browserCommandFor("linux", url)).toEqual(["xdg-open", [url]]);
    });
  });

  describe("MCP config", () => {
    it("uses env-var interpolation instead of the API key", () => {
      expect(buildMcpServerEntry("claude-code")).toEqual({
        type: "http",
        url: "https://slopmachine.dev/api/mcp",
        headers: { Authorization: "Bearer ${SLOPMACHINE_API_KEY}" },
      });
      expect(buildMcpServerEntry("cursor").headers.Authorization).toBe(
        "Bearer ${env:SLOPMACHINE_API_KEY}",
      );
      const cmds = buildRegistrationCommands();
      expect(cmds.claudeCode).toBe(
        'claude mcp add --transport http slopmachine "https://slopmachine.dev/api/mcp" --header "Authorization: Bearer $SLOPMACHINE_API_KEY"',
      );
      expect(cmds.antigravity).toContain("agy mcp add --transport http");
    });

    it("preserves existing mcpServers when merging into .cursor/mcp.json", () => {
      const cursorDir = path.join(tempDir, ".cursor");
      fs.mkdirSync(cursorDir, { recursive: true });
      const mcpPath = path.join(cursorDir, "mcp.json");
      fs.writeFileSync(
        mcpPath,
        JSON.stringify({
          mcpServers: { github: { url: "https://example.com/mcp" } },
        }),
        "utf8",
      );

      const written = configureWorkspaceMcp(tempDir);
      expect(written).toEqual([mcpPath]);

      const parsed = JSON.parse(fs.readFileSync(mcpPath, "utf8"));
      expect(parsed.mcpServers.github).toEqual({
        url: "https://example.com/mcp",
      });
      expect(parsed.mcpServers.slopmachine).toEqual({
        type: "http",
        url: "https://slopmachine.dev/api/mcp",
        headers: { Authorization: "Bearer ${env:SLOPMACHINE_API_KEY}" },
      });
    });
  });

  describe("resolveBundledSkillDir & installSkillFiles", () => {
    it("locates the repository skills/slopmachine directory and installs SKILL.md + references", () => {
      const bundledDir = resolveBundledSkillDir();
      expect(fs.existsSync(path.join(bundledDir, "SKILL.md"))).toBe(true);
      expect(
        fs.existsSync(path.join(bundledDir, "references", "step-types.md")),
      ).toBe(true);

      fs.mkdirSync(path.join(tempDir, ".claude"), { recursive: true });

      const installed = installSkillFiles(tempDir);
      expect(installed).toEqual([
        path.join(tempDir, ".agents", "skills", "slopmachine"),
        path.join(tempDir, ".claude", "skills", "slopmachine"),
      ]);

      for (const dir of installed) {
        const skillContent = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8");
        expect(skillContent).toContain("name: slopmachine");
        expect(
          fs.existsSync(path.join(dir, "references", "step-types.md")),
        ).toBe(true);
      }
    });

    it("rejects --skills-dir outside the project or at its root", () => {
      expect(() =>
        installSkillFiles(tempDir, { skillsDir: "../elsewhere" }),
      ).toThrow(/--skills-dir must be a subdirectory/);
      expect(() =>
        installSkillFiles(tempDir, { skillsDir: os.tmpdir() }),
      ).toThrow(/--skills-dir must be a subdirectory/);
      expect(() => installSkillFiles(tempDir, { skillsDir: "." })).toThrow(
        /--skills-dir must be a subdirectory/,
      );
    });

    it("rejects --skills-dir that escapes the project through a symlinked parent", () => {
      const outside = fs.mkdtempSync(path.join(os.tmpdir(), "sm-outside-"));
      try {
        fs.symlinkSync(outside, path.join(tempDir, "link"), "dir");
        expect(() =>
          installSkillFiles(tempDir, { skillsDir: "link/skill" }),
        ).toThrow(/--skills-dir must be a subdirectory/);
        expect(fs.readdirSync(outside)).toEqual([]);
      } finally {
        fs.rmSync(outside, { recursive: true, force: true });
      }
    });

    it("--symlink refuses to replace an existing directory and leaves it intact", () => {
      const srcDir = path.join(tempDir, "src");
      fs.mkdirSync(srcDir);
      fs.writeFileSync(path.join(srcDir, "app.ts"), "keep me");

      expect(() =>
        installSkillFiles(tempDir, { skillsDir: "src", symlink: true }),
      ).toThrow(/Refusing to replace .*isn't a symlink/);
      expect(fs.readFileSync(path.join(srcDir, "app.ts"), "utf8")).toBe(
        "keep me",
      );
      expect(fs.lstatSync(srcDir).isSymbolicLink()).toBe(false);
    });

    it("--symlink refuses to replace an existing file", () => {
      fs.writeFileSync(path.join(tempDir, "notes.txt"), "keep me");
      expect(() =>
        installSkillFiles(tempDir, { skillsDir: "notes.txt", symlink: true }),
      ).toThrow(/Refusing to replace/);
      expect(fs.readFileSync(path.join(tempDir, "notes.txt"), "utf8")).toBe(
        "keep me",
      );
    });

    it("--symlink creates a link and replaces only an existing symlink", () => {
      const source = resolveBundledSkillDir();
      const [dest] = installSkillFiles(tempDir, { symlink: true });
      expect(fs.lstatSync(dest).isSymbolicLink()).toBe(true);
      expect(fs.realpathSync(dest)).toBe(fs.realpathSync(source));

      // Re-running replaces the link, not the source it points to.
      installSkillFiles(tempDir, { symlink: true });
      expect(fs.lstatSync(dest).isSymbolicLink()).toBe(true);
      expect(fs.existsSync(path.join(source, "SKILL.md"))).toBe(true);
    });

    it("copy mode replaces a previous symlink instead of writing through it", () => {
      const fakeSource = path.join(tempDir, "pkg-skill");
      fs.cpSync(resolveBundledSkillDir(), fakeSource, { recursive: true });
      const dest = path.join(tempDir, ".agents", "skills", "slopmachine");
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      const other = path.join(tempDir, "other-target");
      fs.mkdirSync(other);
      fs.symlinkSync(other, dest, "dir");

      installSkillFiles(tempDir, { sourceSkillDir: fakeSource });
      expect(fs.lstatSync(dest).isSymbolicLink()).toBe(false);
      expect(fs.existsSync(path.join(dest, "SKILL.md"))).toBe(true);
      expect(fs.readdirSync(other)).toEqual([]);
    });

    it("--symlink refuses to link into the npx cache", () => {
      const npxSkill = path.join(
        tempDir,
        ".npm",
        "_npx",
        "abc123",
        "node_modules",
        "@slopmachine",
        "core",
        "dist",
        "skills",
        "slopmachine",
      );
      fs.mkdirSync(npxSkill, { recursive: true });
      fs.writeFileSync(path.join(npxSkill, "SKILL.md"), "name: slopmachine");
      expect(isInNpxCache(npxSkill)).toBe(true);
      expect(isInNpxCache(resolveBundledSkillDir())).toBe(false);

      expect(() =>
        installSkillFiles(tempDir, {
          symlink: true,
          sourceSkillDir: npxSkill,
        }),
      ).toThrow(/npx cache/);
      expect(fs.existsSync(path.join(tempDir, ".agents"))).toBe(false);
      // Copying from the npx cache is fine.
      expect(
        installSkillFiles(tempDir, { sourceSkillDir: npxSkill }),
      ).toHaveLength(1);
    });
  });

  describe("runCli end-to-end", () => {
    it("bootstraps MCP config and installs skill files with an API key from the env", async () => {
      const logs: string[] = [];
      const fetchMock = vi.fn();
      const result = await runCli(["init", "--client", "all"], {
        cwd: tempDir,
        env: { SLOPMACHINE_API_KEY: "slop_live_e2e_key" },
        fetch: fetchMock as any,
        stdout: (msg) => logs.push(msg),
        stderr: (msg) => logs.push(msg),
      });

      expect(result.exitCode).toBe(0);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.apiKey).toBe("slop_live_e2e_key");
      expect(result.mcpFilesWritten).toEqual([
        path.join(tempDir, ".mcp.json"),
        path.join(tempDir, ".cursor", "mcp.json"),
      ]);
      expect(result.skillPathsInstalled).toEqual([
        path.join(tempDir, ".agents", "skills", "slopmachine"),
        path.join(tempDir, ".claude", "skills", "slopmachine"),
      ]);
      for (const file of result.mcpFilesWritten) {
        expect(fs.readFileSync(file, "utf8")).not.toContain("slop_live_e2e_key");
      }
      expect(logs.join("\n")).not.toContain("slop_live_e2e_key");
      expect(logs.join("\n")).toContain("Slop Machine setup complete!");
    });

    it("signs in with the device flow against the canonical API", async () => {
      const logs: string[] = [];
      const openedUrls: string[] = [];
      const { fn, calls } = deviceFetch();
      const env = { XDG_CONFIG_HOME: path.join(tempDir, "config") };

      const result = await runCli(["init"], {
        cwd: tempDir,
        env,
        fetch: fn as any,
        sleep: async () => {},
        now: () => new Date("2026-12-08T12:00:00.000Z"),
        openBrowser: (url) => openedUrls.push(url),
        stdout: (msg) => logs.push(msg),
        stderr: (msg) => logs.push(msg),
      });

      expect(result.exitCode).toBe(0);
      expect(result.apiKey).toBe("slop_live_oauth_access");
      expect(
        calls.every((c) => c.url.startsWith("https://slopmachine.dev/oauth/")),
      ).toBe(true);
      expect(openedUrls).toEqual([
        "https://slopmachine.dev/device?user_code=BCDF-GHJK",
      ]);
      expect(readCredentials(env)).toEqual({
        clientId: "mcpc_cli",
        accessToken: "slop_live_oauth_access",
        accessTokenExpiresAt: "2026-12-15T12:00:00.000Z",
        refreshToken: "mcp_rt_refresh",
      });
      const mcpJson = fs.readFileSync(path.join(tempDir, ".mcp.json"), "utf8");
      expect(mcpJson).not.toContain("slop_live_oauth_access");
      expect(mcpJson).toContain("${SLOPMACHINE_API_KEY}");
      const out = logs.join("\n");
      expect(out).toContain("BCDF-GHJK");
      expect(out).toContain(
          'export SLOPMACHINE_API_KEY="$(npx @slopmachine/core token)"',
      );
      // The token is stored for `token`, never printed.
      expect(out).not.toContain("slop_live_oauth_access");
      expect(out).not.toContain("mcp_rt_refresh");
      expect(
        fs.existsSync(
          path.join(tempDir, ".agents", "skills", "slopmachine", "SKILL.md"),
        ),
      ).toBe(true);
    });

    it("does not open an off-origin verification URL", async () => {
      const logs: string[] = [];
      const openedUrls: string[] = [];
      const { fn } = deviceFetch({
        verificationUriComplete: "https://evil.example/device",
      });
      const result = await runCli(["init"], {
        cwd: tempDir,
        env: { XDG_CONFIG_HOME: path.join(tempDir, "config") },
        fetch: fn as any,
        sleep: async () => {},
        openBrowser: (url) => openedUrls.push(url),
        stdout: (msg) => logs.push(msg),
        stderr: (msg) => logs.push(msg),
      });
      expect(result.exitCode).toBe(1);
      expect(openedUrls).toEqual([]);
      expect(logs.join("\n")).toMatch(/unexpected verification URL/);
    });

    it("checks the --symlink target before starting authentication", async () => {
      fs.mkdirSync(path.join(tempDir, "src"));
      const logs: string[] = [];
      const fetchMock = vi.fn();
      const result = await runCli(
        ["init", "--symlink", "--skills-dir", "src"],
        {
          cwd: tempDir,
          env: {},
          fetch: fetchMock as any,
          stdout: (msg) => logs.push(msg),
          stderr: (msg) => logs.push(msg),
        },
      );
      expect(result.exitCode).toBe(1);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(fs.existsSync(path.join(tempDir, "src"))).toBe(true);
      expect(logs.join("\n")).toMatch(/Refusing to replace/);
    });

    it("reports unknown flags as errors", async () => {
      const logs: string[] = [];
      const result = await runCli(["init", "--base-url", "https://x.dev"], {
        cwd: tempDir,
        env: {},
        stdout: (msg) => logs.push(msg),
        stderr: (msg) => logs.push(msg),
      });
      expect(result.exitCode).toBe(1);
      expect(logs.join("\n")).toMatch(/Unknown option "--base-url"/);
    });
  });
});
