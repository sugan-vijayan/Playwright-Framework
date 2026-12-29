#!/usr/bin/env bash
# Runs the OrangeHRM Playwright suite in Docker. Only Docker is needed on this machine.
#
# EXECUTION COMMAND - for MAC (and Linux / Git Bash on Windows), run from the repo folder:
#   ./run-tests.sh qaGe2 @smoke
# (Windows PowerShell uses run-tests.ps1 instead.)
#
# Optional third argument: one spec file, relative to the repo root. It replaces the tag filter.
#   ./run-tests.sh qaGe1 @smoke tests/01Loginpage.spec.ts
#
# What it runs, in order:
#   1. docker build -t orangehrm-playwright-tests .
#   2. docker run --rm  (mounts .env.local and report folders, sets test_env and TEST_TAG)
#   Full manual commands are in the comments below.
#
# Examples:
#   ./run-tests.sh                           # qaGe2, all tests
#   ./run-tests.sh qaGe1 @smoke              # qaGe1, smoke tests only
#   ./run-tests.sh staging @regression
#   ./run-tests.sh qaGe2 all tests/01Loginpage.spec.ts   # one spec file (ignores the tag)
#
# Credentials are read from environmentConfig/.env.local (git-ignored). Reports are written to docker-reports/.

set -euo pipefail

ENV_NAME="${1:-qaGe2}"
TAG="${2:-all}"
SPEC="${3:-}"

case "$ENV_NAME" in
  qaGe1|qaGe2|staging|prod) ;;
  *) echo "Unknown environment: $ENV_NAME (use qaGe1, qaGe2, staging or prod)"; exit 1 ;;
esac

case "$TAG" in
  all|@smoke|@regression|@sanity) ;;
  *) echo "Unknown tag: $TAG (use all, @smoke, @regression or @sanity)"; exit 1 ;;
esac

ROOT="$(cd "$(dirname "$0")" && pwd)"
IMAGE_NAME="orangehrm-playwright-tests"
ENV_FILE="$ROOT/environmentConfig/.env.local"
HTML_REPORT="$ROOT/docker-reports/html"
RESULTS_DIR="$ROOT/docker-reports/test-results"

if [ "$ENV_NAME" = "prod" ] && [ "$TAG" = "all" ]; then
  echo "WARNING: running the full suite against prod. Only continue if this is approved."
fi

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed or not running. Install Docker Desktop and start it."
  exit 1
fi

if [ ! -f "$ENV_FILE" ]; then
  echo "Missing $ENV_FILE. Create it with the credentials for the environments you run."
  exit 1
fi

mkdir -p "$HTML_REPORT" "$RESULTS_DIR"

cd "$ROOT"

# Step 1 - build the image. Equivalent manual command (run from the repo folder):
#   docker build -t orangehrm-playwright-tests .
docker build -t "$IMAGE_NAME" .

# Step 2 - run the tests. Equivalent manual command (Mac / Git Bash):
#   docker run --rm \
#     --mount "type=bind,source=$PWD/environmentConfig/.env.local,target=/app/environmentConfig/.env.local,readonly" \
#     -e "test_env=qaGe2" \
#     -e "TEST_TAG=@smoke" \
#     --mount "type=bind,source=$PWD/docker-reports/html,target=/app/playwright-report" \
#     --mount "type=bind,source=$PWD/docker-reports/test-results,target=/app/test-results" \
#     orangehrm-playwright-tests
# Change qaGe2 / @smoke to other values, or TEST_TAG=all for the full suite.
# With a spec file, the container runs that file instead of the default tag-filtered command.
# No --project flag: Playwright then runs the file in every project whose testMatch includes it.
CMD=()
if [ -n "$SPEC" ]; then
  if [ ! -f "$ROOT/$SPEC" ]; then
    echo "Spec file not found: $SPEC"
    exit 1
  fi
  CMD=(npx playwright test "$SPEC")
fi

set +e
docker run --rm \
  --mount "type=bind,source=$ENV_FILE,target=/app/environmentConfig/.env.local,readonly" \
  -e "test_env=$ENV_NAME" \
  -e "TEST_TAG=$TAG" \
  --mount "type=bind,source=$HTML_REPORT,target=/app/playwright-report" \
  --mount "type=bind,source=$RESULTS_DIR,target=/app/test-results" \
  "$IMAGE_NAME" \
  ${CMD[@]+"${CMD[@]}"}
EXIT_CODE=$?
set -e

echo ""
echo "HTML report: $HTML_REPORT/index.html"
exit $EXIT_CODE
