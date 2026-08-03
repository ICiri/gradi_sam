#!/usr/bin/env bash
# Compatibility wrapper. The implementation is Node-based so the same command
# works from Windows, macOS, Linux, Git Bash, and WSL.
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/compose.mjs" "$@"
