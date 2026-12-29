#!/usr/bin/env bash
# Runs the OrangeHRM Playwright suite in Docker. Only Docker is needed on this machine.
#
# Examples:
#   ./run-tests.sh                           # qaGe2, all tests
#   ./run-tests.sh qaGe1 @smoke              # qaGe1, smoke tests only
#   ./run-tests.sh staging @regression
#
# Credentials are read from environmentConfig/.env.local (git-ignored). Reports are written to docker-reports/.

set -euo pipefail

ENV_NAME="${1:-qaGe2}"
TAG="${2:-all}"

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
docker build -t "$IMAGE_NAME" .

set +e
docker run --rm \
  --mount "type=bind,source=$ENV_FILE,target=/app/environmentConfig/.env.local,readonly" \
  -e "test_env=$ENV_NAME" \
  -e "TEST_TAG=$TAG" \
  --mount "type=bind,source=$HTML_REPORT,target=/app/playwright-report" \
  --mount "type=bind,source=$RESULTS_DIR,target=/app/test-results" \
  "$IMAGE_NAME"
EXIT_CODE=$?
set -e

echo ""
echo "HTML report: $HTML_REPORT/index.html"
exit $EXIT_CODE
