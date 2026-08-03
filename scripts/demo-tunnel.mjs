#!/usr/bin/env node

import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";

const root = resolve(import.meta.dirname, "..");
const runtimeDir = resolve(root, ".demo-tunnel");
const statePath = resolve(runtimeDir, "state.json");
const tunnelLogPath = resolve(runtimeDir, "cloudflared.log");
const appLogPath = resolve(runtimeDir, "app.log");
const demoPort = positiveInteger("DEMO_PORT", process.env.DEMO_PORT || "3200");
const metricsPort = positiveInteger("DEMO_METRICS_PORT", process.env.DEMO_METRICS_PORT || "20241");
const cloudflared = process.env.CLOUDFLARED_BIN || "cloudflared";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const loopbackOrigins = [
  `http://localhost:${demoPort}`,
  `http://127.0.0.1:${demoPort}`,
];

function fail(message, result) {
  console.error(`error: ${message}`);
  if (result?.stdout) process.stderr.write(result.stdout);
  if (result?.stderr) process.stderr.write(result.stderr);
  process.exit(1);
}

function positiveInteger(name, value) {
  if (!/^[1-9][0-9]*$/.test(value) || Number(value) > 65535) {
    fail(`${name} must be an integer between 1 and 65535 (received: ${value})`);
  }
  return Number(value);
}

function sleep(milliseconds) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, milliseconds));
}

function processRunning(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function loadState() {
  if (!existsSync(statePath)) return {};
  try {
    return JSON.parse(readFileSync(statePath, "utf8"));
  } catch (error) {
    fail(`cannot read ${statePath}: ${error.message}`);
  }
}

function saveState(state) {
  mkdirSync(runtimeDir, { recursive: true });
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function ensureProjectEnv() {
  const envPath = resolve(root, ".env");
  if (existsSync(envPath)) return;

  const secret = randomBytes(32).toString("hex");
  const contents = [
    "DATABASE_URL=postgres://postgres:postgres@localhost:5433/rentbuild",
    `BETTER_AUTH_SECRET=${secret}`,
    "BETTER_AUTH_URL=http://localhost:3000",
    "SMTP_HOST=localhost",
    "SMTP_PORT=1025",
    'EMAIL_FROM="RentBuild <noreply@rentbuild.local>"',
    "EXTRA_TRUSTED_ORIGINS=",
    "",
  ].join("\n");

  writeFileSync(envPath, contents, { encoding: "utf8", flag: "wx" });
  console.log("env:    created .env with local development defaults and a generated auth secret");
}

function loadProjectEnv() {
  const envPath = resolve(root, ".env");
  return existsSync(envPath) ? parseEnv(readFileSync(envPath, "utf8")) : {};
}

function requireProjectEnv(projectEnv) {
  const required = ["DATABASE_URL", "BETTER_AUTH_SECRET"];
  const missing = required.filter((name) => !projectEnv[name]?.trim());
  if (missing.length) {
    fail(`.env is missing required values: ${missing.join(", ")}`);
  }
}

function permanentOrigins(projectEnv) {
  return (projectEnv.EXTRA_TRUSTED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function assertNoSharedWildcard(origins) {
  const unsafe = origins.find((origin) => /^https:\/\/\*\.trycloudflare\.com\/?$/i.test(origin));
  if (unsafe) {
    fail(
      `${unsafe} trusts every Cloudflare quick tunnel. Remove it from .env; ` +
      "this script injects the exact live hostname automatically.",
    );
  }
}

function checkCloudflared() {
  const result = spawnSync(cloudflared, ["--version"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error?.code === "ENOENT") {
    const hint = process.platform === "win32"
      ? "Install it with 'winget install Cloudflare.cloudflared', or set CLOUDFLARED_BIN."
      : "Install cloudflared or set CLOUDFLARED_BIN to its executable path.";
    fail(`cloudflared is not installed or is not on PATH. ${hint}`);
  }
  if (result.status !== 0) fail("cloudflared could not start", result);
}

function launchDetached(command, args, logPath, env = process.env, cwd = root) {
  mkdirSync(runtimeDir, { recursive: true });
  const logFd = openSync(logPath, "a");
  const child = spawn(command, args, {
    cwd,
    env,
    detached: true,
    windowsHide: true,
    stdio: ["ignore", logFd, logFd],
  });
  child.unref();
  closeSync(logFd);
  return child.pid;
}

async function waitForTunnelUrl(pid, previousSize = 0) {
  const deadline = Date.now() + 30_000;
  const pattern = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/gi;

  while (Date.now() < deadline) {
    if (!processRunning(pid)) {
      fail(`cloudflared exited before publishing a URL. See ${tunnelLogPath}`);
    }
    if (existsSync(tunnelLogPath)) {
      const text = readFileSync(tunnelLogPath, "utf8").slice(previousSize);
      const matches = text.match(pattern);
      if (matches?.length) return matches.at(-1).toLowerCase();
    }
    await sleep(250);
  }
  fail(`cloudflared did not publish a quick-tunnel URL within 30 seconds. See ${tunnelLogPath}`);
}

async function ensureTunnel(state) {
  if (processRunning(state.tunnelPid) && state.publicUrl) {
    return { pid: state.tunnelPid, publicUrl: state.publicUrl, reused: true };
  }

  checkCloudflared();
  mkdirSync(runtimeDir, { recursive: true });
  const previousSize = existsSync(tunnelLogPath) ? readFileSync(tunnelLogPath).length : 0;
  const pid = launchDetached(
    cloudflared,
    [
      "tunnel",
      "--no-autoupdate",
      "--metrics", `127.0.0.1:${metricsPort}`,
      "--url", `http://127.0.0.1:${demoPort}`,
    ],
    tunnelLogPath,
  );
  const publicUrl = await waitForTunnelUrl(pid, previousSize);
  return { pid, publicUrl, reused: false };
}

function runChecked(command, args, description, env = process.env) {
  const result = spawnSync(command, args, {
    cwd: root,
    env,
    encoding: "utf8",
    windowsHide: true,
    stdio: "inherit",
  });
  if (result.error) fail(`${description}: ${result.error.message}`);
  if (result.status !== 0) fail(description);
}

function runNpm(args, description, env = process.env) {
  if (process.env.npm_execpath) {
    runChecked(process.execPath, [process.env.npm_execpath, ...args], description, env);
    return;
  }
  runChecked(npm, args, description, env);
}

function prepareDatabase(projectEnv) {
  const env = { ...process.env, ...projectEnv };
  console.log("database: starting PostgreSQL and Mailpit");
  runChecked(
    process.execPath,
    [resolve(root, "scripts", "compose.mjs"), "up"],
    "development services failed to start",
    env,
  );
  console.log("database: applying migrations");
  runNpm(["run", "db:migrate"], "database migration failed", env);
  console.log("database: applying idempotent seed data");
  runNpm(["run", "db:seed"], "database seed failed", env);
}

function runBuild(projectEnv) {
  if (process.env.DEMO_SKIP_BUILD === "1") {
    if (!existsSync(resolve(root, ".next", "standalone", "server.js"))) {
      fail("DEMO_SKIP_BUILD=1 was set, but .next/standalone/server.js does not exist");
    }
    console.log("build: skipped by DEMO_SKIP_BUILD=1");
  } else {
    console.log("build: creating a fresh standalone production build");
    runNpm(
      ["run", "build"],
      "production build failed",
      { ...process.env, ...projectEnv },
    );
  }

  const standalone = resolve(root, ".next", "standalone");
  const staticSource = resolve(root, ".next", "static");
  if (!existsSync(resolve(standalone, "server.js"))) {
    fail("standalone server is missing; confirm next.config.ts has output: 'standalone'");
  }
  mkdirSync(resolve(standalone, ".next"), { recursive: true });
  cpSync(staticSource, resolve(standalone, ".next", "static"), { recursive: true, force: true });
  const publicSource = resolve(root, "public");
  if (existsSync(publicSource)) {
    cpSync(publicSource, resolve(standalone, "public"), { recursive: true, force: true });
  }
}

async function waitForLocalApp(pid) {
  const deadline = Date.now() + 30_000;
  const url = `http://127.0.0.1:${demoPort}/`;
  while (Date.now() < deadline) {
    if (!processRunning(pid)) fail(`application exited during startup. See ${appLogPath}`);
    try {
      const response = await fetch(url, { redirect: "manual" });
      if (response.status < 500) return;
    } catch {
      // The listener may not be ready yet.
    }
    await sleep(300);
  }
  fail(`application did not become ready on ${url} within 30 seconds. See ${appLogPath}`);
}

async function waitForPublicApp(publicUrl) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(publicUrl, { redirect: "manual" });
      if (response.status < 500) return response.status;
    } catch {
      // The edge route may still be propagating.
    }
    await sleep(500);
  }
  fail(`public tunnel did not become healthy within 30 seconds: ${publicUrl}`);
}

function terminate(pid) {
  if (!processRunning(pid)) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      encoding: "utf8",
      windowsHide: true,
    });
    return;
  }
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      return;
    }
  }
}

async function stopApp(state) {
  if (!processRunning(state.appPid)) return;
  console.log(`app: stopping pid ${state.appPid}`);
  terminate(state.appPid);
  for (let attempt = 0; attempt < 30 && processRunning(state.appPid); attempt += 1) {
    await sleep(100);
  }
}

async function up() {
  mkdirSync(runtimeDir, { recursive: true });
  const state = loadState();
  ensureProjectEnv();
  const projectEnv = loadProjectEnv();
  requireProjectEnv(projectEnv);
  const configuredOrigins = permanentOrigins(projectEnv);
  assertNoSharedWildcard(configuredOrigins);

  prepareDatabase(projectEnv);
  runBuild(projectEnv);

  const tunnel = await ensureTunnel(state);
  console.log(`tunnel: ${tunnel.reused ? "reusing" : "started"} pid ${tunnel.pid}`);
  console.log(`url:    ${tunnel.publicUrl}`);

  await stopApp(state);

  const trustedOrigins = [tunnel.publicUrl, ...loopbackOrigins, ...configuredOrigins];
  const uniqueOrigins = [...new Set(trustedOrigins)];
  const standalone = resolve(root, ".next", "standalone");
  const env = {
    ...process.env,
    ...projectEnv,
    NODE_ENV: "production",
    PORT: String(demoPort),
    HOSTNAME: "127.0.0.1",
    BETTER_AUTH_URL: tunnel.publicUrl,
    EXTRA_TRUSTED_ORIGINS: uniqueOrigins.join(","),
  };

  const appPid = launchDetached(process.execPath, ["server.js"], appLogPath, env, standalone);
  const nextState = {
    demoPort,
    metricsPort,
    publicUrl: tunnel.publicUrl,
    tunnelPid: tunnel.pid,
    appPid,
    betterAuthUrl: tunnel.publicUrl,
    trustedOrigins: uniqueOrigins,
  };
  saveState(nextState);

  await waitForLocalApp(appPid);
  const publicStatus = await waitForPublicApp(tunnel.publicUrl);
  console.log(`app:    pid ${appPid}, local HTTP 200-ready`);
  console.log(`public: HTTP ${publicStatus}`);
  console.log("demo is ready");
}

async function status() {
  const state = loadState();
  if (!state.publicUrl) {
    console.log("demo is down (no state file)");
    process.exitCode = 1;
    return;
  }

  const appRunning = processRunning(state.appPid);
  const tunnelRunning = processRunning(state.tunnelPid);
  const drift = state.demoPort !== demoPort || state.betterAuthUrl !== state.publicUrl ||
    !state.trustedOrigins?.includes(state.publicUrl);
  const wildcard = state.trustedOrigins?.some((origin) => /^https:\/\/\*\.trycloudflare\.com\/?$/i.test(origin));

  console.log(`url:       ${state.publicUrl}`);
  console.log(`app:       ${appRunning ? `running (pid ${state.appPid})` : "stopped"}`);
  console.log(`tunnel:    ${tunnelRunning ? `running (pid ${state.tunnelPid})` : "stopped"}`);
  console.log(`auth URL:  ${state.betterAuthUrl || "unknown"}`);
  console.log(`origins:   ${(state.trustedOrigins || []).join(", ") || "unknown"}`);
  console.log(`drift:     ${drift ? "YES - run demo:up" : "none"}`);
  if (wildcard) console.log("warning: a shared-domain wildcard is active; run demo:up after removing it from .env");

  try {
    const local = await fetch(`http://127.0.0.1:${state.demoPort}/`, { redirect: "manual" });
    console.log(`local:     HTTP ${local.status}`);
  } catch {
    console.log("local:     unreachable");
  }

  if (!appRunning || !tunnelRunning || drift || wildcard) process.exitCode = 1;
}

function url() {
  const state = loadState();
  if (!processRunning(state.tunnelPid) || !state.publicUrl) fail("demo tunnel is not running");
  console.log(state.publicUrl);
}

async function down() {
  const state = loadState();
  await stopApp(state);
  if (processRunning(state.tunnelPid)) {
    console.log(`tunnel: stopping pid ${state.tunnelPid}`);
    terminate(state.tunnelPid);
  }
  rmSync(statePath, { force: true });
  console.log("demo is down");
}

function help() {
  console.log(`usage: node scripts/demo-tunnel.mjs up|status|url|down

Environment:
  DEMO_PORT=3200             local standalone app port
  DEMO_METRICS_PORT=20241    cloudflared metrics port
  DEMO_SKIP_BUILD=1          reuse an existing standalone build
  CLOUDFLARED_BIN=<path>     explicit cloudflared executable`);
}

const command = process.argv[2] || "up";
switch (command) {
  case "up":
    await up();
    break;
  case "status":
    await status();
    break;
  case "url":
    url();
    break;
  case "down":
    await down();
    break;
  case "help":
  case "--help":
  case "-h":
    help();
    break;
  default:
    help();
    process.exitCode = 1;
}
