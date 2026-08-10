#!/usr/bin/env bash
# Runs the RentBuild production build behind a Cloudflare quick tunnel.
#
# Single source of truth for the demo topology:
#   - the port is defined once, here (DEMO_PORT), and every consumer derives
#     from it: the app, the tunnel target, the local trusted origin, health checks
#   - the public URL is DISCOVERED from cloudflared at runtime and never pasted
#     into .env or into any other file, because a quick tunnel gets a new random
#     hostname on every start
#
# The app process gets BETTER_AUTH_URL and EXTRA_TRUSTED_ORIGINS derived from
# that discovery, so remote sign-in works and verification / reset e-mails carry
# links a remote guest can actually click. Permanent origins can still be listed
# in .env, they are appended, not replaced.
#
# usage: scripts/demo-tunnel.sh [up|status|url|down]
set -euo pipefail

DEMO_PORT="${DEMO_PORT:-3200}"
DEMO_BIND="${DEMO_BIND:-127.0.0.1}"
CLOUDFLARED_BIN="${CLOUDFLARED_BIN:-/tmp/cloudflared-demo/cloudflared}"
TUNNEL_LOG="${TUNNEL_LOG:-/tmp/rentbuild-tunnel.log}"
APP_LOG="${APP_LOG:-/tmp/rentbuild-prod.log}"
METRICS_ADDR="${METRICS_ADDR:-127.0.0.1:20250}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STANDALONE="$REPO_ROOT/.next/standalone"
ENV_FILE="$REPO_ROOT/.env"

log() { printf '%s\n' "$*" >&2; }
die() { log "error: $*"; exit 1; }

# --- process discovery ------------------------------------------------------

app_pid() {
  # pid listening on the demo port, empty when nothing serves it
  ss -ltnpH "sport = :$DEMO_PORT" 2>/dev/null |
    grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2
}

tunnel_pid() {
  # cloudflared pointed at our demo port
  pgrep -f "cloudflared.*--url http://localhost:$DEMO_PORT" 2>/dev/null | head -1
}

metrics_of() {
  # cloudflared picks a random metrics port unless told otherwise, so read it
  # back from the process instead of assuming
  local pid="$1"
  ss -ltnpH 2>/dev/null | grep "pid=$pid," |
    grep -oE '127\.0\.0\.1:[0-9]+' | head -1
}

tunnel_hostname() {
  local pid="$1" addr host
  addr="$(metrics_of "$pid")"
  if [ -n "$addr" ]; then
    host="$(curl -s --max-time 3 "http://$addr/quicktunnel" 2>/dev/null |
      grep -oE '[a-z0-9-]+\.trycloudflare\.com' | head -1 || true)"
    [ -n "$host" ] && { printf '%s\n' "$host"; return 0; }
  fi
  # fallback: whatever the tunnel printed into a log we can find
  host="$(grep -hoE '[a-z0-9-]+\.trycloudflare\.com' \
    "$TUNNEL_LOG" /tmp/rentbuild-tunnel*.log 2>/dev/null | tail -1 || true)"
  [ -n "$host" ] && printf '%s\n' "$host"
}

# --- lifecycle --------------------------------------------------------------

ensure_tunnel() {
  local pid
  pid="$(tunnel_pid)"
  if [ -n "$pid" ]; then
    log "tunnel: reusing running cloudflared (pid $pid), hostname unchanged"
    printf '%s\n' "$pid"
    return 0
  fi
  [ -x "$CLOUDFLARED_BIN" ] || die "cloudflared not found at $CLOUDFLARED_BIN (set CLOUDFLARED_BIN)"
  log "tunnel: starting cloudflared for http://localhost:$DEMO_PORT"
  setsid nohup "$CLOUDFLARED_BIN" tunnel \
    --url "http://localhost:$DEMO_PORT" \
    --metrics "$METRICS_ADDR" \
    --logfile "$TUNNEL_LOG" >>"$TUNNEL_LOG" 2>&1 &
  disown || true
  local i
  for i in $(seq 1 60); do
    sleep 0.5
    pid="$(tunnel_pid)"
    [ -n "$pid" ] && [ -n "$(tunnel_hostname "$pid")" ] && break
  done
  [ -n "$pid" ] || die "cloudflared did not start, see $TUNNEL_LOG"
  printf '%s\n' "$pid"
}

stop_app() {
  local pid
  pid="$(app_pid)"
  [ -n "$pid" ] || { log "app: nothing listening on :$DEMO_PORT"; return 0; }
  log "app: stopping pid $pid"
  kill -TERM "$pid" 2>/dev/null || true
  local i
  for i in $(seq 1 20); do
    [ -z "$(app_pid)" ] && break
    sleep 0.5
  done
  if [ -n "$(app_pid)" ]; then
    log "app: still up, sending KILL"
    kill -KILL "$pid" 2>/dev/null || true
    sleep 1
  fi
}

start_app() {
  local public_url="$1"
  [ -f "$STANDALONE/server.js" ] || die "no standalone build at $STANDALONE, run: npm run build"

  # base environment from .env (secret, database, smtp, permanent origins)
  set -a
  # shellcheck disable=SC1090
  [ -f "$ENV_FILE" ] && . "$ENV_FILE"
  set +a

  local permanent="${EXTRA_TRUSTED_ORIGINS:-}"
  # Every origin below is derived, none is hardcoded twice: the public URL comes
  # from cloudflared, the loopback ones from DEMO_PORT.
  local origins="$public_url,http://localhost:$DEMO_PORT,http://$DEMO_BIND:$DEMO_PORT"
  [ -n "$permanent" ] && origins="$origins,$permanent"

  export BETTER_AUTH_URL="$public_url"
  export EXTRA_TRUSTED_ORIGINS="$origins"
  export PORT="$DEMO_PORT"
  export HOSTNAME="$DEMO_BIND"
  export NODE_ENV=production

  log "app: starting on $DEMO_BIND:$DEMO_PORT"
  log "app: BETTER_AUTH_URL=$BETTER_AUTH_URL"
  log "app: EXTRA_TRUSTED_ORIGINS=$EXTRA_TRUSTED_ORIGINS"
  # Detach completely: new session, and all three standard fds pointed away from
  # this script. Otherwise the server inherits our stdout and any pipeline
  # around this script (for example "demo-tunnel.sh up | tail") never sees EOF.
  local prev="$PWD"
  cd "$STANDALONE"
  setsid node server.js </dev/null >>"$APP_LOG" 2>&1 &
  local new_pid=$!
  disown "$new_pid" 2>/dev/null || true
  cd "$prev"

  local i
  for i in $(seq 1 40); do
    sleep 0.5
    if curl -sf -o /dev/null --max-time 3 "http://$DEMO_BIND:$DEMO_PORT/"; then
      log "app: local health ok"
      return 0
    fi
  done
  die "app did not become healthy, see $APP_LOG"
}

# --- commands ---------------------------------------------------------------

cmd_up() {
  local tpid host public_url
  tpid="$(ensure_tunnel)"
  host="$(tunnel_hostname "$tpid")"
  [ -n "$host" ] || die "could not read the tunnel hostname, see $TUNNEL_LOG"
  public_url="https://$host"

  stop_app
  start_app "$public_url"

  printf 'waiting for the public URL'
  local i code
  for i in $(seq 1 30); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$public_url/" || true)"
    [ "$code" = "200" ] && break
    printf .
    sleep 1
  done
  echo
  log ""
  log "demo is up"
  log "  public:  $public_url"
  log "  local:   http://$DEMO_BIND:$DEMO_PORT"
  log "  public / returned: ${code:-no answer}"
  log "  app log:    $APP_LOG"
  log "  tunnel log: $TUNNEL_LOG"
  log "  mailpit:    http://localhost:8025"
  log ""
  log "note: e-mail links now point at $public_url, so remote guests can click them."
  log "note: baseURL is https, so session cookies carry the Secure flag."
}

cmd_status() {
  local apid tpid host running_origins running_base
  apid="$(app_pid)"; tpid="$(tunnel_pid)"
  host=""; [ -n "$tpid" ] && host="$(tunnel_hostname "$tpid")"

  log "port:    $DEMO_PORT"
  log "app:     ${apid:-not running}"
  log "tunnel:  ${tpid:-not running}${host:+ (https://$host)}"

  if [ -n "$apid" ] && [ -r "/proc/$apid/environ" ]; then
    running_origins="$(tr '\0' '\n' < "/proc/$apid/environ" | grep '^EXTRA_TRUSTED_ORIGINS=' | cut -d= -f2- || true)"
    running_base="$(tr '\0' '\n' < "/proc/$apid/environ" | grep '^BETTER_AUTH_URL=' | cut -d= -f2- || true)"
    log "running BETTER_AUTH_URL:        ${running_base:-unset}"
    log "running EXTRA_TRUSTED_ORIGINS: ${running_origins:-unset}"
    if [ -n "$host" ]; then
      case "$running_origins" in
        *"$host"*) log "drift:   none, the app trusts the live tunnel hostname" ;;
        *) log "drift:   YES, the app does not trust https://$host, re-run: $0 up" ;;
      esac
      case "$running_origins" in
        *'*'*) log "warning: a wildcard origin is live; on a shared domain that also whitelists redirect targets" ;;
      esac
    fi
  fi
}

cmd_url() {
  local tpid host
  tpid="$(tunnel_pid)" || true
  [ -n "${tpid:-}" ] || die "no tunnel running for port $DEMO_PORT"
  host="$(tunnel_hostname "$tpid")"
  [ -n "$host" ] || die "could not read the tunnel hostname"
  printf 'https://%s\n' "$host"
}

cmd_down() {
  stop_app
  local tpid
  tpid="$(tunnel_pid)" || true
  if [ -n "${tpid:-}" ]; then
    log "tunnel: stopping pid $tpid"
    kill -TERM "$tpid" 2>/dev/null || true
  fi
  log "demo is down"
}

case "${1:-up}" in
  up) cmd_up ;;
  status) cmd_status ;;
  url) cmd_url ;;
  down) cmd_down ;;
  *) echo "usage: $0 up|status|url|down" >&2; exit 1 ;;
esac
