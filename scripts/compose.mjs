#!/usr/bin/env node

import { spawnSync } from "node:child_process";

const config = {
  pgName: process.env.PG_NAME || "rentbuild-db",
  mailName: process.env.MAIL_NAME || "rentbuild-mail",
  bindAddress: process.env.BIND_ADDRESS || "127.0.0.1",
  pgPort: process.env.PG_PORT || "5433",
  smtpPort: process.env.SMTP_PORT || "1025",
  mailpitPort: process.env.MAILPIT_PORT || "8025",
  waitTimeoutSeconds: process.env.WAIT_TIMEOUT_SECONDS || "60",
};

function fail(message, result) {
  console.error(`error: ${message}`);
  if (result?.stdout) process.stderr.write(result.stdout);
  if (result?.stderr) process.stderr.write(result.stderr);
  process.exit(1);
}

function validatePositiveInteger(name, value) {
  if (!/^[1-9][0-9]*$/.test(value)) {
    fail(`${name} must be a positive integer (received: ${value})`);
  }
  return Number(value);
}

function validatePort(name, value) {
  const port = validatePositiveInteger(name, value);
  if (port > 65535) {
    fail(`${name} must be between 1 and 65535 (received: ${value})`);
  }
}

function docker(args, options = {}) {
  const result = spawnSync("docker", args, {
    encoding: "utf8",
    windowsHide: true,
    ...options,
  });

  if (result.error?.code === "ENOENT") {
    fail("Docker CLI is not installed or is not on PATH");
  }
  return result;
}

function requireDocker() {
  const result = docker(["info"]);
  if (result.status !== 0) {
    fail("Docker daemon is unavailable; start Docker Desktop and retry. Diagnostic output follows:", result);
  }
}

function containerInspect(name, format) {
  const args = ["container", "inspect"];
  if (format) args.push("--format", format);
  args.push(name);
  return docker(args);
}

function containerExists(name) {
  return containerInspect(name).status === 0;
}

function containerRunning(name) {
  const result = containerInspect(name, "{{.State.Running}}");
  return result.status === 0 && result.stdout.trim() === "true";
}

function runChecked(args, description, options) {
  const result = docker(args, options);
  if (result.status !== 0) fail(description, result);
  return result;
}

function startExistingContainer(name) {
  if (containerRunning(name)) {
    console.log(`container ${name} is already running`);
    return;
  }

  console.log(`starting existing container ${name}`);
  runChecked(["start", name], `could not start ${name}`);
}

function startOrCreatePostgres() {
  if (containerExists(config.pgName)) {
    startExistingContainer(config.pgName);
    return;
  }

  console.log(`creating container ${config.pgName} on ${config.bindAddress}:${config.pgPort}`);
  runChecked(
    [
      "run", "-d", "--name", config.pgName,
      "-e", "POSTGRES_PASSWORD=postgres",
      "-e", "POSTGRES_DB=rentbuild",
      "-p", `${config.bindAddress}:${config.pgPort}:5432`,
      "-v", "rentbuild_pgdata:/var/lib/postgresql/data",
      "postgres:16",
    ],
    `could not create ${config.pgName}`,
  );
}

function startOrCreateMailpit() {
  if (containerExists(config.mailName)) {
    startExistingContainer(config.mailName);
    return;
  }

  console.log(
    `creating container ${config.mailName} on SMTP ${config.bindAddress}:${config.smtpPort} and UI ${config.bindAddress}:${config.mailpitPort}`,
  );
  runChecked(
    [
      "run", "-d", "--name", config.mailName,
      "-p", `${config.bindAddress}:${config.smtpPort}:1025`,
      "-p", `${config.bindAddress}:${config.mailpitPort}:8025`,
      "axllent/mailpit",
    ],
    `could not create ${config.mailName}`,
  );
}

function assertPortMapping(container, containerPort, expected) {
  const result = docker(["port", container, containerPort]);
  const actual = result.status === 0 ? result.stdout.trim() : "";
  if (!actual.split(/\r?\n/).some((line) => line.endsWith(`:${expected}`))) {
    fail(
      `${container} does not expose ${containerPort} on configured host port ${expected} ` +
      `(actual: ${actual || "none"}); run 'npm run db:down' and then 'npm run db:up' to recreate it`,
      result.status === 0 ? undefined : result,
    );
  }
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForPostgres() {
  const timeoutMs = Number(config.waitTimeoutSeconds) * 1000;
  const startedAt = Date.now();
  process.stdout.write("waiting for postgres");

  while (true) {
    const ready = docker(["exec", config.pgName, "pg_isready", "-U", "postgres", "-d", "rentbuild"]);
    if (ready.status === 0) {
      process.stdout.write(" ready\n");
      return;
    }

    if (!containerRunning(config.pgName)) {
      process.stdout.write("\n");
      const logs = docker(["logs", config.pgName]);
      fail(`${config.pgName} stopped before becoming ready`, logs);
    }

    if (Date.now() - startedAt >= timeoutMs) {
      process.stdout.write("\n");
      const logs = docker(["logs", "--tail", "50", config.pgName]);
      fail(`Postgres was not ready after ${config.waitTimeoutSeconds}s`, logs);
    }

    process.stdout.write(".");
    await sleep(500);
  }
}

function stopContainers() {
  let found = false;
  for (const name of [config.pgName, config.mailName]) {
    if (!containerExists(name)) continue;
    console.log(`removing container ${name}`);
    runChecked(["rm", "-f", name], `could not remove ${name}`);
    found = true;
  }
  if (!found) console.log("development containers are already stopped");
}

function printHelp() {
  console.error("usage: node scripts/compose.mjs up|down|stop|ps|logs [container]|psql");
}

async function main() {
  validatePort("PG_PORT", config.pgPort);
  validatePort("SMTP_PORT", config.smtpPort);
  validatePort("MAILPIT_PORT", config.mailpitPort);
  validatePositiveInteger("WAIT_TIMEOUT_SECONDS", config.waitTimeoutSeconds);

  const command = process.argv[2] || "up";
  requireDocker();

  switch (command) {
    case "up":
      startOrCreatePostgres();
      startOrCreateMailpit();
      assertPortMapping(config.pgName, "5432/tcp", config.pgPort);
      assertPortMapping(config.mailName, "1025/tcp", config.smtpPort);
      assertPortMapping(config.mailName, "8025/tcp", config.mailpitPort);
      await waitForPostgres();
      console.log(`postgres: postgres://postgres:postgres@localhost:${config.pgPort}/rentbuild`);
      console.log(`mailpit:  http://localhost:${config.mailpitPort} (smtp localhost:${config.smtpPort})`);
      break;
    case "down":
    case "stop":
      stopContainers();
      break;
    case "ps": {
      const result = docker([
        "ps", "-a", "--filter", "name=rentbuild-",
        "--format", "table {{.Names}}\t{{.Status}}\t{{.Ports}}",
      ], { stdio: "inherit" });
      if (result.status !== 0) fail("could not list development containers");
      break;
    }
    case "logs": {
      const result = docker(["logs", "-f", process.argv[3] || config.pgName], { stdio: "inherit" });
      if (result.status !== 0 && result.signal !== "SIGINT") fail("could not stream container logs");
      break;
    }
    case "psql": {
      if (!containerRunning(config.pgName)) fail(`${config.pgName} is not running; run 'npm run db:up' first`);
      const result = docker(
        ["exec", "-it", config.pgName, "psql", "-U", "postgres", "-d", "rentbuild"],
        { stdio: "inherit" },
      );
      if (result.status !== 0) fail("psql exited with an error");
      break;
    }
    default:
      printHelp();
      process.exit(1);
  }
}

main().catch((error) => fail(error instanceof Error ? error.stack || error.message : String(error)));
