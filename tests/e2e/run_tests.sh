#!/usr/bin/env bash
set -e

# ==============================================================================
# AGV/AMR Log Center Modernization: End-to-End Test Suite Runner
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

export BASE_URL="${BASE_URL:-http://127.0.0.1:9999}"

echo "================================================================"
echo " Starting AGV/AMR Log Center E2E Test Suite"
echo " Target Base URL: $BASE_URL"
echo "================================================================"

node "$SCRIPT_DIR/log_center_e2e_suite.mjs"
exit $?
