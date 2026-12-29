# Runs the OrangeHRM Playwright suite in Docker. Only Docker Desktop is needed on this machine.
#
# EXECUTION COMMAND - for WINDOWS (PowerShell), run from the repo folder:
#   .\run-tests.ps1 -Env qaGe2 -Tag @smoke
# (Mac uses run-tests.sh instead.)
#
# What it runs, in order:
#   1. docker build -t orangehrm-playwright-tests .
#   2. docker run --rm  (mounts .env.local and report folders, sets test_env and TEST_TAG)
#   Full manual commands are in the comments below.
#
# Examples:
#   .\run-tests.ps1                              # qaGe2, all tests
#   .\run-tests.ps1 -Env qaGe1 -Tag @smoke       # qaGe1, smoke tests only
#   .\run-tests.ps1 -Env staging -Tag @regression
#   .\run-tests.ps1 -Spec tests/01Loginpage.spec.ts              # one spec file (ignores -Tag)
#   .\run-tests.ps1 -Env qaGe1 -Tag @smoke -Spec tests/01Loginpage.spec.ts  (run in windows PowerShell, no quotes needed for @smoke)
#   .\run-tests.ps1 -Env qaGe1 -Tag '@smoke' -Spec tests/01Loginpage.spec.ts ( run in vs code terminal, quotes needed for @smoke )


# Credentials are read from environmentConfig\.env.local (git-ignored). Reports are written to docker-reports\.

param(
    [ValidateSet("qaGe1", "qaGe2", "staging", "prod")]
    [string]$Env = "qaGe2",

    [ValidateSet("all", "@smoke", "@regression", "@sanity")]
    [string]$Tag = "all",

    # Optional: one spec file, relative to the repo root (e.g. tests/01Loginpage.spec.ts).
    # When set, it replaces the tag filter.
    [string]$Spec = ""
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$imageName = "orangehrm-playwright-tests"
$envFile = Join-Path $root "environmentConfig\.env.local"
$htmlReport = Join-Path $root "docker-reports\html"
$resultsDir = Join-Path $root "docker-reports\test-results"

if ($Env -eq "prod" -and $Tag -eq "all") {
    Write-Warning "Running the full suite against prod. Only continue if this is approved."
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error "Docker is not installed or not running. Install Docker Desktop and start it."
    exit 1
}

if (-not (Test-Path $envFile)) {
    Write-Error "Missing $envFile. Create it with the credentials for the environments you run."
    exit 1
}

if ($Spec -and -not (Test-Path (Join-Path $root $Spec))) {
    Write-Error "Spec file not found: $Spec"
    exit 1
}

New-Item -ItemType Directory -Force -Path $htmlReport, $resultsDir | Out-Null

Set-Location $root

# Step 1 - build the image. Equivalent manual command (run from the repo folder):
#   docker build -t orangehrm-playwright-tests .
docker build -t $imageName .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

# Step 2 - run the tests. Equivalent manual command (Windows PowerShell):
#   docker run --rm `
#     --mount "type=bind,source=${PWD}\environmentConfig\.env.local,target=/app/environmentConfig/.env.local,readonly" `
#     -e "test_env=qaGe2" `
#     -e "TEST_TAG=@smoke" `
#     --mount "type=bind,source=${PWD}\docker-reports\html,target=/app/playwright-report" `
#     --mount "type=bind,source=${PWD}\docker-reports\test-results,target=/app/test-results" `
#     orangehrm-playwright-tests
# Change qaGe2 / @smoke to other values, or TEST_TAG=all for the full suite.
$runArgs = @(
    "--rm",
    "--mount", "type=bind,source=$envFile,target=/app/environmentConfig/.env.local,readonly",
    "-e", "test_env=$Env",
    "-e", "TEST_TAG=$Tag",
    "--mount", "type=bind,source=$htmlReport,target=/app/playwright-report",
    "--mount", "type=bind,source=$resultsDir,target=/app/test-results",
    $imageName
)
# With -Spec, the container runs that file instead of the default tag-filtered command.
# No --project flag: Playwright then runs the file in every project whose testMatch includes it.
if ($Spec) {
    $runArgs += @("npx", "playwright", "test", $Spec)
}

& docker run @runArgs

$exitCode = $LASTEXITCODE
Write-Host ""
Write-Host "HTML report: $htmlReport\index.html"
exit $exitCode

# - Remove one record: click the trash icon in the Actions column of the Builds view.
# - Remove the build cache: run docker builder prune in PowerShell.
#   Docker will ask for confirmation. The next build will be slower because it has to rebuild the layers.
# - Remove old images: run docker image prune to delete untagged images left over from earlier builds.