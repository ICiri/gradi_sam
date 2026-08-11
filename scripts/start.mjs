#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "..");
const standaloneRoot = resolve(root, ".next", "standalone");
const standaloneServer = resolve(standaloneRoot, "server.js");

function fail(message, result) {
  console.error(`error: ${message}`);
  if (result?.stdout) process.stderr.write(result.stdout);
  if (result?.stderr) process.stderr.write(result.stderr);
  process.exit(result?.status || 1);
}

function run(command, args, description, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    encoding: "utf8",
    windowsHide: true,
    stdio: "inherit",
    ...options,
  });

  if (result.error) fail(`${description}: ${result.error.message}`, result);
  if (result.status !== 0) fail(description, result);
  return result;
}

function runNpm(args, description) {
  // Calling npm.cmd from a Node process is unreliable on some Windows setups.
  // Reuse the npm CLI that launched this script whenever it is available.
  if (process.env.npm_execpath) {
    return run(process.execPath, [process.env.npm_execpath, ...args], description);
  }

  return run(process.platform === "win32" ? "npm.cmd" : "npm", args, description);
}

function prepareStandaloneAssets() {
  const staticSource = resolve(root, ".next", "static");
  if (existsSync(staticSource)) {
    const staticTarget = resolve(standaloneRoot, ".next", "static");
    mkdirSync(resolve(standaloneRoot, ".next"), { recursive: true });
    cpSync(staticSource, staticTarget, { recursive: true, force: true });
  }

  const publicSource = resolve(root, "public");
  if (existsSync(publicSource)) {
    cpSync(publicSource, resolve(standaloneRoot, "public"), {
      recursive: true,
      force: true,
    });
  }
}

console.log("services: starting PostgreSQL and Mailpit");
run(process.execPath, [resolve(root, "scripts", "compose.mjs"), "up"], "development services failed to start");

console.log("database: applying migrations");
runNpm(["run", "db:migrate"], "database migration failed");

console.log("database: applying seed data");
runNpm(["run", "db:seed"], "database seed failed");

if (!existsSync(standaloneServer)) {
  fail(".next/standalone/server.js does not exist. Run 'npm run build' first.");
}

prepareStandaloneAssets();

console.log(`app: starting standalone server on ${process.env.HOSTNAME || "0.0.0.0"}:${process.env.PORT || "3000"}`);
run(process.execPath, [standaloneServer], "standalone server exited with an error", {
  cwd: standaloneRoot,
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: process.env.PORT || "3000",
    HOSTNAME: process.env.HOSTNAME || "0.0.0.0",
  },
});
