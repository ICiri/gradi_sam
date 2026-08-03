#!/usr/bin/env bash
# Compatibility wrapper. The implementation is Node-based so demo management
# works identically on Windows, macOS, Linux, Git Bash, and WSL.
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/demo-tunnel.mjs" "$@"
