// Side-effect-free CLI implementation. The executable entry point is
// `src/bin.ts`, which calls `runCli()`. Nothing in this module runs on import,
// and it isn't exported from the package (internal to the `slopmachine` bin).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

export type AgentClient = "cursor" | "claude-code" | "antigravity" | "all";

export type CliCommand = "init" | "login" | "token" | "help" | "version";

export interface CliOptions {
  command: CliCommand;
  apiKey?: string;
  client?: AgentClient;
  agentName: string;
  skillsDir?: string;
  symlink: boolean;
  skipSkill: boolean;
  skipMcp: boolean;
  cwd: string;
}

/** RFC 8628 grant type for the OAuth device authorization grant. */
export const DEVICE_CODE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

/** A started device sign-in (RFC 8628 §3.2), with the client it was started for. */
export interface DeviceAuthorization {
  clientId: string;
  deviceCode: string;
  userCode: string;
  /** Validated canonical URL to open: `verification_uri_complete` when the server sends one. */
  verificationUri: string;
  /** Seconds until the device code expires. */
  expiresIn: number;
  /** Minimum seconds between token polls. */
  interval: number;
}

/** Tokens from the token endpoint. The access token is a Bearer token for `/api/mcp`. */
export interface OAuthTokens {
  accessToken: string;
  refreshToken: string | null;
  /** Seconds until the access token expires, or `null` when it does not. */
  expiresIn: number | null;
}

/** What `login` stores in the user's config directory (mode 0600), never in the project. */
export interface StoredCredentials {
  clientId: string;
  accessToken: string;
  /** ISO time the access token expires, or `null`. */
  accessTokenExpiresAt: string | null;
  refreshToken: string | null;
}

export interface McpServerConfigEntry {
  type: "http";
  url: string;
  headers: Record<string, string>;
}

/** Which env-var interpolation syntax the target config file understands. */
export type McpConfigFlavor = "claude-code" | "cursor";

export interface CliDependencies {
  fetch?: typeof globalThis.fetch;
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  stdout?: (msg: string) => void;
  stderr?: (msg: string) => void;
  sleep?: (ms: number) => Promise<void>;
  openBrowser?: (url: string) => void;
  /** Overrides the server's poll interval (tests). */
  pollIntervalMs?: number;
  /** Overrides the device code lifetime used as the poll deadline (tests). */
  pollTimeoutMs?: number;
  now?: () => Date;
  /** Overrides the bundled skill directory (tests). */
  sourceSkillDir?: string;
}

export interface CliResult {
  exitCode: number;
  apiKey?: string;
  mcpFilesWritten: string[];
  skillPathsInstalled: string[];
}

/** The canonical Slop Machine origin. Deliberately not configurable. */
export const SLOPMACHINE_ORIGIN = "https://slopmachine.dev";
export const MCP_URL = `${SLOPMACHINE_ORIGIN}/api/mcp`;
export const API_KEY_ENV_VAR = "SLOPMACHINE_API_KEY";
/** Refresh the stored access token when it has less than this left (seconds). */
const TOKEN_MIN_VALIDITY_SECONDS = 24 * 60 * 60;
const MCP_SERVER_NAME = "slopmachine";
const DEFAULT_AGENT_NAME = "Slop Machine CLI";
const VALID_CLIENTS: readonly AgentClient[] = [
  "cursor",
  "claude-code",
  "antigravity",
  "all",
];

function takeValue(argv: string[], i: number, flag: string): string {
  const val = argv[i];
  if (val === undefined || val.startsWith("-")) {
    throw new Error(`${flag} requires a value`);
  }
  return val.trim();
}

function parseClient(val: string | undefined): AgentClient {
  if (!val || !VALID_CLIENTS.includes(val as AgentClient)) {
    throw new Error(`--client must be one of: ${VALID_CLIENTS.join(", ")}`);
  }
  return val as AgentClient;
}

/**
 * Parses CLI arguments for `npx @slopmachine/core init` / `login`.
 * Throws on unknown commands, unknown flags and unexpected arguments.
 */
export function parseCliArgs(
  argv: string[],
  cwd: string = process.cwd(),
  env: NodeJS.ProcessEnv = process.env,
): CliOptions {
  const options: CliOptions = {
    command: "init",
    apiKey: env[API_KEY_ENV_VAR]?.trim() || undefined,
    agentName: DEFAULT_AGENT_NAME,
    symlink: false,
    skipSkill: false,
    skipMcp: false,
    cwd,
  };

  let commandSet = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h" || arg === "help") {
      options.command = "help";
      return options;
    }
    if (arg === "--version" || arg === "-v" || arg === "version") {
      options.command = "version";
      return options;
    }

    if (!arg.startsWith("-")) {
      if (!commandSet && (arg === "init" || arg === "login" || arg === "token")) {
        options.command = arg;
        commandSet = true;
        continue;
      }
      throw new Error(
        commandSet
          ? `Unexpected argument "${arg}" (run with --help for usage).`
          : `Unknown command "${arg}". Expected "init", "login" or "token" (run with --help for usage).`,
      );
    }

    const eq = arg.indexOf("=");
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1).trim();
    const value = () => {
      if (inline !== undefined) {
        if (!inline) throw new Error(`${flag} requires a value`);
        return inline;
      }
      return takeValue(argv, ++i, flag);
    };
    const noValue = () => {
      if (inline !== undefined) {
        throw new Error(`${flag} doesn't take a value`);
      }
    };

    switch (flag) {
      case "--api-key":
      case "-k":
        options.apiKey = value();
        break;
      case "--client":
      case "-c":
        options.client = parseClient(value());
        break;
      case "--agent-name":
        options.agentName = value();
        break;
      case "--skills-dir":
        options.skillsDir = value();
        break;
      case "--symlink":
        noValue();
        options.symlink = true;
        break;
      case "--no-skill":
        noValue();
        options.skipSkill = true;
        break;
      case "--no-mcp":
        noValue();
        options.skipMcp = true;
        break;
      default:
        throw new Error(
          `Unknown option "${flag}" (run with --help for usage).`,
        );
    }
  }

  return options;
}

/**
 * Checks that a verification URL supplied by the server points at the
 * canonical Slop Machine origin over HTTPS, and returns it normalised.
 * Throws otherwise, so the CLI never opens an arbitrary URL or scheme.
 */
export function validateVerificationUri(uri: string): string {
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error("Server returned an invalid verification URL.");
  }
  if (parsed.protocol !== "https:" || parsed.origin !== SLOPMACHINE_ORIGIN) {
    throw new Error(
      `Server returned an unexpected verification URL (expected ${SLOPMACHINE_ORIGIN}).`,
    );
  }
  return parsed.href;
}

async function readOAuthError(
  response: Response,
): Promise<{ error: string; description: string }> {
  try {
    const body = (await response.json()) as {
      error?: unknown;
      error_description?: unknown;
    };
    if (typeof body?.error === "string") {
      return {
        error: body.error,
        description:
          typeof body.error_description === "string"
            ? body.error_description
            : body.error,
      };
    }
  } catch {
    // fall through
  }
  return { error: "http_error", description: `HTTP ${response.status}` };
}

function postForm(
  fetchFn: typeof globalThis.fetch,
  pathname: string,
  params: Record<string, string>,
): Promise<Response> {
  return fetchFn(`${SLOPMACHINE_ORIGIN}${pathname}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams(params).toString(),
  });
}

function parseTokens(body: Record<string, unknown>): OAuthTokens {
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new Error("Invalid token response from server");
  }
  return {
    accessToken: body.access_token,
    refreshToken:
      typeof body.refresh_token === "string" ? body.refresh_token : null,
    expiresIn: typeof body.expires_in === "number" ? body.expires_in : null,
  };
}

/**
 * Registers a public OAuth client for the device authorization grant (RFC 7591).
 * Device-only clients need no redirect URIs.
 */
export async function registerDeviceClient(options: {
  agentName?: string;
  fetchImpl?: typeof globalThis.fetch;
}): Promise<string> {
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const response = await fetchFn(`${SLOPMACHINE_ORIGIN}/oauth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_name: options.agentName || DEFAULT_AGENT_NAME,
      grant_types: [DEVICE_CODE_GRANT, "refresh_token"],
      token_endpoint_auth_method: "none",
    }),
  });
  if (!response.ok) {
    const { description } = await readOAuthError(response);
    throw new Error(
      `Failed to register with Slop Machine (${response.status}): ${description}`,
    );
  }
  const body = (await response.json()) as { client_id?: unknown };
  if (typeof body.client_id !== "string" || !body.client_id) {
    throw new Error("Invalid registration response from server");
  }
  return body.client_id;
}

/**
 * Starts the OAuth device authorization grant (RFC 8628): registers a client
 * unless `clientId` is given, then asks `/oauth/device_authorization` for a
 * device code and a user code.
 */
export async function startDeviceAuthorization(options: {
  agentName?: string;
  clientId?: string;
  fetchImpl?: typeof globalThis.fetch;
}): Promise<DeviceAuthorization> {
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const clientId =
    options.clientId ||
    (await registerDeviceClient({ agentName: options.agentName, fetchImpl: fetchFn }));

  const response = await postForm(fetchFn, "/oauth/device_authorization", {
    client_id: clientId,
  });
  if (!response.ok) {
    const { description } = await readOAuthError(response);
    throw new Error(
      `Failed to start Slop Machine sign-in (${response.status}): ${description}`,
    );
  }
  const data = (await response.json()) as Record<string, unknown>;
  if (
    typeof data.device_code !== "string" ||
    typeof data.user_code !== "string" ||
    typeof data.verification_uri !== "string"
  ) {
    throw new Error("Invalid device authorization response from server");
  }
  const verificationUri = validateVerificationUri(
    typeof data.verification_uri_complete === "string"
      ? data.verification_uri_complete
      : data.verification_uri,
  );
  return {
    clientId,
    deviceCode: data.device_code,
    userCode: data.user_code,
    verificationUri,
    expiresIn: typeof data.expires_in === "number" ? data.expires_in : 600,
    interval: typeof data.interval === "number" ? data.interval : 5,
  };
}

/**
 * Polls the token endpoint until the user approves the device sign-in in the
 * browser (RFC 8628 §3.4–3.5): keeps polling on `authorization_pending`, adds
 * 5 seconds on `slow_down`, and stops on `access_denied` or `expired_token`.
 */
export async function pollDeviceToken(options: {
  clientId: string;
  deviceCode: string;
  /** Seconds between polls (from the device authorization response). */
  interval?: number;
  /** Seconds until the device code expires. */
  expiresIn?: number;
  fetchImpl?: typeof globalThis.fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  now?: () => number;
}): Promise<OAuthTokens> {
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const sleepFn =
    options.sleepImpl ||
    ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));
  const now = options.now || Date.now;
  let interval = options.interval ?? 5;
  const deadline = now() + (options.expiresIn ?? 600) * 1000;

  while (now() < deadline) {
    await sleepFn(interval * 1000);
    const response = await postForm(fetchFn, "/oauth/token", {
      grant_type: DEVICE_CODE_GRANT,
      client_id: options.clientId,
      device_code: options.deviceCode,
    });
    if (response.ok) {
      return parseTokens((await response.json()) as Record<string, unknown>);
    }
    const { error, description } = await readOAuthError(response);
    if (error === "authorization_pending") continue;
    if (error === "slow_down") {
      interval += 5;
      continue;
    }
    if (error === "access_denied") {
      throw new Error("Sign-in was denied in the browser.");
    }
    if (error === "expired_token") {
      throw new Error(
        "The sign-in code expired before it was approved. Run `npx @slopmachine/core login` again.",
      );
    }
    throw new Error(`Sign-in failed (${response.status}): ${description}`);
  }

  throw new Error(
    "Timed out waiting for browser approval. Run `npx @slopmachine/core login` again.",
  );
}

/** Exchanges a refresh token for new tokens. The previous access token stops working. */
export async function refreshAccessToken(options: {
  clientId: string;
  refreshToken: string;
  fetchImpl?: typeof globalThis.fetch;
}): Promise<OAuthTokens> {
  const fetchFn = options.fetchImpl || globalThis.fetch;
  const response = await postForm(fetchFn, "/oauth/token", {
    grant_type: "refresh_token",
    client_id: options.clientId,
    refresh_token: options.refreshToken,
  });
  if (!response.ok) {
    const { error, description } = await readOAuthError(response);
    if (error === "invalid_grant") {
      throw new Error(
        "Your Slop Machine sign-in has expired or was disconnected. Run `npx @slopmachine/core login` again.",
      );
    }
    throw new Error(`Token refresh failed (${response.status}): ${description}`);
  }
  return parseTokens((await response.json()) as Record<string, unknown>);
}

/** `$XDG_CONFIG_HOME/slopmachine/credentials.json`, else `~/.config/slopmachine/credentials.json`. */
export function credentialsPath(env: NodeJS.ProcessEnv = process.env): string {
  const base =
    env.XDG_CONFIG_HOME?.trim() ||
    path.join(env.HOME?.trim() || os.homedir(), ".config");
  return path.join(base, "slopmachine", "credentials.json");
}

export function readCredentials(
  env: NodeJS.ProcessEnv = process.env,
): StoredCredentials | null {
  try {
    const data = JSON.parse(fs.readFileSync(credentialsPath(env), "utf8"));
    if (
      data &&
      typeof data.clientId === "string" &&
      typeof data.accessToken === "string"
    ) {
      return {
        clientId: data.clientId,
        accessToken: data.accessToken,
        accessTokenExpiresAt:
          typeof data.accessTokenExpiresAt === "string"
            ? data.accessTokenExpiresAt
            : null,
        refreshToken:
          typeof data.refreshToken === "string" ? data.refreshToken : null,
      };
    }
  } catch {
    // missing or unreadable
  }
  return null;
}

/** Writes the credentials readable by the current user only (0600, directory 0700). */
export function writeCredentials(
  credentials: StoredCredentials,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const file = credentialsPath(env);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(credentials, null, 2) + "\n", {
    encoding: "utf8",
    mode: 0o600,
  });
  // `mode` only applies when the file is created.
  fs.chmodSync(file, 0o600);
  return file;
}

function toStored(
  clientId: string,
  tokens: OAuthTokens,
  now: Date,
  previousRefreshToken: string | null = null,
): StoredCredentials {
  return {
    clientId,
    accessToken: tokens.accessToken,
    accessTokenExpiresAt:
      tokens.expiresIn === null
        ? null
        : new Date(now.getTime() + tokens.expiresIn * 1000).toISOString(),
    refreshToken: tokens.refreshToken ?? previousRefreshToken,
  };
}

/**
 * Returns a valid access token from the stored credentials, refreshing it
 * (and saving the rotated tokens) when it has less than a day left.
 */
export async function getStoredAccessToken(options: {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof globalThis.fetch;
  now?: () => Date;
}): Promise<string> {
  const env = options.env || process.env;
  const now = (options.now || (() => new Date()))();
  const stored = readCredentials(env);
  if (!stored) {
    throw new Error(
      "Not signed in. Run `npx @slopmachine/core login` first.",
    );
  }
  const expiresAt = stored.accessTokenExpiresAt
    ? Date.parse(stored.accessTokenExpiresAt)
    : Number.POSITIVE_INFINITY;
  if (expiresAt - now.getTime() > TOKEN_MIN_VALIDITY_SECONDS * 1000) {
    return stored.accessToken;
  }
  if (!stored.refreshToken) {
    throw new Error(
      "Your Slop Machine sign-in has expired. Run `npx @slopmachine/core login` again.",
    );
  }
  const tokens = await refreshAccessToken({
    clientId: stored.clientId,
    refreshToken: stored.refreshToken,
    fetchImpl: options.fetchImpl,
  });
  writeCredentials(toStored(stored.clientId, tokens, now, stored.refreshToken), env);
  return tokens.accessToken;
}

/**
 * Builds the MCP server entry for a project config file. The API key is never
 * written: the `Authorization` header references the `SLOPMACHINE_API_KEY`
 * environment variable using the interpolation syntax of the target tool
 * (`${VAR}` for Claude Code's `.mcp.json`, `${env:VAR}` for Cursor).
 */
export function buildMcpServerEntry(
  flavor: McpConfigFlavor,
): McpServerConfigEntry {
  const ref =
    flavor === "cursor" ? `\${env:${API_KEY_ENV_VAR}}` : `\${${API_KEY_ENV_VAR}}`;
  return {
    type: "http",
    url: MCP_URL,
    headers: { Authorization: `Bearer ${ref}` },
  };
}

/**
 * CLI registration commands, with an env-var placeholder instead of the key.
 */
export function buildRegistrationCommands(): {
  claudeCode: string;
  antigravity: string;
} {
  const header = `--header "Authorization: Bearer $${API_KEY_ENV_VAR}"`;
  return {
    claudeCode: `claude mcp add --transport http ${MCP_SERVER_NAME} "${MCP_URL}" ${header}`,
    antigravity: `agy mcp add --transport http ${MCP_SERVER_NAME} "${MCP_URL}" ${header}`,
  };
}

function mergeMcpJsonFile(
  filePath: string,
  entry: McpServerConfigEntry,
): void {
  let existing: Record<string, any> = {};
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf8").trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          existing = parsed;
        }
      }
    } catch {
      // If the existing file is malformed JSON, keep a backup before writing
      try {
        fs.copyFileSync(filePath, `${filePath}.bak`);
      } catch {
        // ignore backup error
      }
    }
  }

  const currentServers =
    existing.mcpServers &&
    typeof existing.mcpServers === "object" &&
    !Array.isArray(existing.mcpServers)
      ? existing.mcpServers
      : {};

  const updated = {
    ...existing,
    mcpServers: { ...currentServers, [MCP_SERVER_NAME]: entry },
  };

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(updated, null, 2) + "\n", "utf8");
}

/**
 * Writes or merges the Slop Machine remote MCP server into workspace config
 * files (`.mcp.json` and/or `.cursor/mcp.json`). The API key itself is never
 * written; see {@link buildMcpServerEntry}.
 */
export function configureWorkspaceMcp(
  cwd: string,
  options?: { client?: AgentClient },
): string[] {
  const client = options?.client;
  const claudeFile = path.join(cwd, ".mcp.json");
  const cursorFile = path.join(cwd, ".cursor", "mcp.json");
  const targets: Array<[string, McpConfigFlavor]> = [];

  if (client === "cursor") {
    targets.push([cursorFile, "cursor"]);
  } else if (client === "claude-code" || client === "antigravity") {
    targets.push([claudeFile, "claude-code"]);
  } else if (client === "all") {
    targets.push([claudeFile, "claude-code"], [cursorFile, "cursor"]);
  } else {
    // Auto-detect based on workspace directories
    const hasCursorDir = fs.existsSync(path.join(cwd, ".cursor"));
    const hasMcpJson = fs.existsSync(claudeFile);
    const hasClaudeDir = fs.existsSync(path.join(cwd, ".claude"));

    if (hasCursorDir) targets.push([cursorFile, "cursor"]);
    if (hasMcpJson || hasClaudeDir || !hasCursorDir) {
      targets.push([claudeFile, "claude-code"]);
    }
  }

  for (const [filePath, flavor] of targets) {
    mergeMcpJsonFile(filePath, buildMcpServerEntry(flavor));
  }

  return targets.map(([filePath]) => filePath);
}

function moduleDir(): string {
  return path.dirname(fileURLToPath(import.meta.url));
}

/**
 * Resolves the directory containing the bundled `skills/slopmachine` files.
 */
export function resolveBundledSkillDir(): string {
  const currentDir = moduleDir();

  const candidates = [
    // Packaged inside packages/core/dist/skills/slopmachine
    path.resolve(currentDir, "skills/slopmachine"),
    // Monorepo root from packages/core/src or packages/core/dist
    path.resolve(currentDir, "../../../skills/slopmachine"),
    path.resolve(currentDir, "../../skills/slopmachine"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "SKILL.md"))) {
      return candidate;
    }
  }

  throw new Error(
    "Could not locate bundled skills/slopmachine/SKILL.md. Try running `npx skills add slopmachine-dev/slopmachine-sdk`.",
  );
}

/**
 * Reads the CLI version from `@slopmachine/core`'s package.json, which sits one
 * level above both `src/` and `dist/`.
 */
export function readCliVersion(): string {
  try {
    const pkgPath = path.resolve(moduleDir(), "../package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    if (pkg?.name === "@slopmachine/core" && typeof pkg.version === "string") {
      return pkg.version;
    }
  } catch {
    // fall through
  }
  return "unknown";
}

function isWithin(parent: string, child: string): boolean {
  const rel = path.relative(parent, child);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/** Realpath of `p`, or of its deepest existing ancestor joined with the rest. */
function realpathLenient(p: string): string {
  const missing: string[] = [];
  let current = p;
  for (;;) {
    try {
      return path.join(fs.realpathSync(current), ...missing.reverse());
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return p;
      missing.push(path.basename(current));
      current = parent;
    }
  }
}

/** True when `p` is inside npm's temporary `npx` cache (`~/.npm/_npx/...`). */
export function isInNpxCache(p: string): boolean {
  return path.resolve(p).split(/[\\/]+/).includes("_npx");
}

export interface SkillInstallOptions {
  client?: AgentClient;
  skillsDir?: string;
  symlink?: boolean;
  sourceSkillDir?: string;
}

/**
 * Works out where the skill would be installed and checks it is safe to do so,
 * without touching the filesystem. Throws when:
 * - `--skills-dir` resolves to the project root or outside it,
 * - `--symlink` would replace an existing file or directory that isn't a symlink,
 * - `--symlink` would point into the temporary npx cache.
 */
export function planSkillInstall(
  cwd: string,
  options: SkillInstallOptions = {},
): { sourceDir: string; targetDirs: string[] } {
  const sourceDir = options.sourceSkillDir || resolveBundledSkillDir();
  const root = path.resolve(cwd);
  const targetDirs: string[] = [];

  if (options.skillsDir) {
    const dest = path.resolve(root, options.skillsDir);
    if (
      !isWithin(root, dest) ||
      !isWithin(realpathLenient(root), realpathLenient(dest))
    ) {
      throw new Error(
        `--skills-dir must be a subdirectory of the current project (${root}); got "${options.skillsDir}".`,
      );
    }
    targetDirs.push(dest);
  } else {
    targetDirs.push(path.join(root, ".agents", "skills", "slopmachine"));
    if (
      options.client === "claude-code" ||
      options.client === "all" ||
      fs.existsSync(path.join(root, ".claude"))
    ) {
      targetDirs.push(path.join(root, ".claude", "skills", "slopmachine"));
    }
  }

  if (options.symlink) {
    if (isInNpxCache(realpathLenient(sourceDir))) {
      throw new Error(
        "--symlink needs @slopmachine/core installed in this project (npm install -D @slopmachine/core). " +
          "This copy is running from the temporary npx cache, so a symlink to it would break when the cache is cleared. " +
          "Install the package locally, or run without --symlink to copy the files.",
      );
    }
    for (const dest of targetDirs) {
      if (path.resolve(dest) === path.resolve(sourceDir)) continue;
      let stat: fs.Stats;
      try {
        stat = fs.lstatSync(dest);
      } catch {
        continue; // doesn't exist yet
      }
      if (!stat.isSymbolicLink()) {
        throw new Error(
          `Refusing to replace ${dest} with a symlink: it already exists and isn't a symlink. ` +
            "Remove it yourself, choose another --skills-dir, or run without --symlink.",
        );
      }
    }
  }

  return { sourceDir, targetDirs };
}

/**
 * Copies or symlinks `skills/slopmachine` (`SKILL.md` and `references/`) into
 * the target workspace. Never deletes anything except an existing symlink at
 * the destination.
 */
export function installSkillFiles(
  cwd: string,
  options: SkillInstallOptions = {},
): string[] {
  const { sourceDir, targetDirs } = planSkillInstall(cwd, options);
  const installed: string[] = [];

  for (const destDir of targetDirs) {
    if (path.resolve(destDir) === path.resolve(sourceDir)) {
      installed.push(destDir);
      continue;
    }

    let existing: fs.Stats | undefined;
    try {
      existing = fs.lstatSync(destDir);
    } catch {
      existing = undefined;
    }

    // An existing symlink (from an earlier --symlink run) is removed, never
    // followed: copying through it would write into the package itself.
    if (existing?.isSymbolicLink()) {
      fs.unlinkSync(destDir);
    } else if (existing && options.symlink) {
      // planSkillInstall already refuses this; never delete real files.
      throw new Error(`Refusing to replace ${destDir}: it isn't a symlink.`);
    }

    if (options.symlink) {
      fs.mkdirSync(path.dirname(destDir), { recursive: true });
      fs.symlinkSync(sourceDir, destDir, "dir");
    } else {
      fs.mkdirSync(destDir, { recursive: true });
      fs.cpSync(sourceDir, destDir, { recursive: true });
    }
    installed.push(destDir);
  }

  return installed;
}

/**
 * Returns the command and arguments used to open `url` in a browser. Each is
 * run with `execFile` (no shell). On Windows `rundll32 url.dll` is used rather
 * than `cmd /c start`, which would let cmd interpret characters in the URL.
 */
export function browserCommandFor(
  platform: NodeJS.Platform,
  url: string,
): [string, string[]] {
  if (platform === "darwin") return ["open", [url]];
  if (platform === "win32") {
    return ["rundll32", ["url.dll,FileProtocolHandler", url]];
  }
  return ["xdg-open", [url]];
}

function defaultOpenBrowser(url: string): void {
  if (process.env.CI || process.env.NODE_ENV === "test") return;
  let safeUrl: string;
  try {
    safeUrl = validateVerificationUri(url);
  } catch {
    return;
  }
  const [cmd, args] = browserCommandFor(process.platform, safeUrl);
  try {
    execFile(cmd, args, () => {
      // Ignore browser launch errors in headless shells
    });
  } catch {
    // Ignore
  }
}

export function formatHelpText(): string {
  return `
Slop Machine CLI (@slopmachine/core)

Usage:
  npx @slopmachine/core init [options]
  npx @slopmachine/core login [options]
  npx @slopmachine/core token

Commands:
  init                  Sign in, configure MCP server, and install Agent Skill (default)
  login                 Sign in (or use an API key) and configure MCP server
  token                 Print a valid access token from the stored sign-in, refreshing it
                        when needed: export ${API_KEY_ENV_VAR}="$(npx @slopmachine/core token)"

Sign-in uses the OAuth device flow, so it works over SSH and on machines without a browser:
open the printed URL on any device, check the code and approve. The sign-in is stored in
~/.config/slopmachine/credentials.json (readable only by you) and shows up under
Account → Connected Apps & Keys, where you can disconnect it.

Options:
  --api-key, -k <key>   Use an existing slop_live_... API key instead of browser login
                        (prefer setting ${API_KEY_ENV_VAR}, which is read automatically)
  --client, -c <name>   Target agent client: cursor | claude-code | antigravity | all
  --skills-dir <path>   Custom skill install directory (must be inside the project)
  --symlink             Symlink the skill instead of copying it (needs @slopmachine/core
                        installed in the project, and never replaces non-symlinks)
  --no-skill            Skip installing skills/slopmachine/SKILL.md
  --no-mcp              Skip writing MCP configuration files
  --agent-name <name>   Name shown on the approval screen and in Connected Apps
  --help, -h            Show this help message
  --version, -v         Print CLI version

MCP config files reference the ${API_KEY_ENV_VAR} environment variable; the API key
itself is never written to them.
`.trim();
}

/**
 * Executes the Slop Machine CLI workflow.
 */
export async function runCli(
  argv: string[] = process.argv.slice(2),
  deps: CliDependencies = {},
): Promise<CliResult> {
  const stdout = deps.stdout || ((msg: string) => console.log(msg));
  const stderr = deps.stderr || ((msg: string) => console.error(msg));
  const cwd = deps.cwd || process.cwd();
  const env = deps.env || process.env;
  const openBrowser = deps.openBrowser || defaultOpenBrowser;
  const fail = (err: unknown): CliResult => {
    stderr(`Error: ${(err as Error)?.message || String(err)}`);
    return { exitCode: 1, mcpFilesWritten: [], skillPathsInstalled: [] };
  };

  let options: CliOptions;
  try {
    options = parseCliArgs(argv, cwd, env);
  } catch (err) {
    return fail(err);
  }

  if (options.command === "help") {
    stdout(formatHelpText());
    return { exitCode: 0, mcpFilesWritten: [], skillPathsInstalled: [] };
  }

  if (options.command === "version") {
    stdout(readCliVersion());
    return { exitCode: 0, mcpFilesWritten: [], skillPathsInstalled: [] };
  }

  if (options.command === "token") {
    try {
      const token = await getStoredAccessToken({
        env,
        fetchImpl: deps.fetch,
        now: deps.now,
      });
      stdout(token);
      return { exitCode: 0, mcpFilesWritten: [], skillPathsInstalled: [] };
    } catch (err) {
      return fail(err);
    }
  }

  const installSkill = options.command === "init" && !options.skipSkill;
  const skillOptions: SkillInstallOptions = {
    client: options.client,
    skillsDir: options.skillsDir,
    symlink: options.symlink,
    sourceSkillDir: deps.sourceSkillDir,
  };

  try {
    // Check the skill target before asking the user to approve anything.
    if (installSkill) planSkillInstall(cwd, skillOptions);

    let apiKey = options.apiKey;
    let signedIn = false;

    if (!apiKey && (!options.skipMcp || options.command === "login")) {
      stdout("Starting Slop Machine sign-in...");
      const device = await startDeviceAuthorization({
        agentName: options.agentName,
        fetchImpl: deps.fetch,
      });

      stdout("");
      stdout(`  Open:  ${device.verificationUri}`);
      stdout(`  Code:  ${device.userCode}`);
      stdout("");
      stdout(
        "Sign in on any device, check the code matches, and approve. Waiting...",
      );

      openBrowser(device.verificationUri);

      const tokens = await pollDeviceToken({
        clientId: device.clientId,
        deviceCode: device.deviceCode,
        interval:
          deps.pollIntervalMs !== undefined
            ? deps.pollIntervalMs / 1000
            : device.interval,
        expiresIn:
          deps.pollTimeoutMs !== undefined
            ? deps.pollTimeoutMs / 1000
            : device.expiresIn,
        fetchImpl: deps.fetch,
        sleepImpl: deps.sleep,
      });

      const file = writeCredentials(
        toStored(device.clientId, tokens, (deps.now || (() => new Date()))()),
        env,
      );
      apiKey = tokens.accessToken;
      signedIn = true;
      stdout("Signed in!");
      stdout(`Saved your sign-in to ${file} (readable only by you).`);
    }

    const mcpFilesWritten: string[] = [];
    if (apiKey && !options.skipMcp) {
      const files = configureWorkspaceMcp(cwd, { client: options.client });
      mcpFilesWritten.push(...files);
      for (const file of files) {
        stdout(`Configured MCP server in ${path.relative(cwd, file) || file}`);
      }

      const commands = buildRegistrationCommands();
      stdout("");
      stdout("CLI Registration Commands (optional):");
      stdout(`  Claude Code:  ${commands.claudeCode}`);
      stdout(`  Antigravity:  ${commands.antigravity}`);
    }

    if (signedIn) {
      stdout("");
      stdout(
        `The MCP config reads your token from the ${API_KEY_ENV_VAR} environment variable; it isn't written to any project file.`,
      );
      stdout(
        "Add this to the environment your agent runs in (e.g. your shell profile), then restart the agent:",
      );
      stdout(`  export ${API_KEY_ENV_VAR}="$(npx @slopmachine/core token)"`);
      stdout(
        "Access tokens last 7 days; `token` refreshes the stored sign-in when needed.",
      );
    } else if (apiKey && !options.skipMcp && !env[API_KEY_ENV_VAR]?.trim()) {
      stdout("");
      stdout(
        `The MCP config reads your key from the ${API_KEY_ENV_VAR} environment variable; it isn't written to any file.`,
      );
      stdout(
        `Set ${API_KEY_ENV_VAR} in the environment your agent runs in (e.g. your shell profile), then restart the agent.`,
      );
    }

    const skillPathsInstalled: string[] = [];
    if (installSkill) {
      const installed = installSkillFiles(cwd, skillOptions);
      skillPathsInstalled.push(...installed);
      for (const dir of installed) {
        stdout(
          `Installed Slop Machine skill in ${path.relative(cwd, dir) || dir}`,
        );
      }
    }

    stdout("");
    stdout("Slop Machine setup complete!");
    return { exitCode: 0, apiKey, mcpFilesWritten, skillPathsInstalled };
  } catch (err) {
    return fail(err);
  }
}
