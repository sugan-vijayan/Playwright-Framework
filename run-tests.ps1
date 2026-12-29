# Runs the OrangeHRM Playwright suite in Docker. Only Docker Desktop is needed on this machine.
#
# Examples:
#   .\run-tests.ps1                              # qaGe2, all tests
#   .\run-tests.ps1 -Env qaGe1 -Tag @smoke       # qaGe1, smoke tests only
#   .\run-tests.ps1 -Env staging -Tag @regression
#
# Credentials are read from environmentConfig\.env.local (git-ignored). Reports are written to docker-reports\.

param(
    [ValidateSet("qaGe1", "qaGe2", "staging", "prod")]
    [string]$Env = "qaGe2",

    [ValidateSet("all", "@smoke", "@regression", "@sanity")]
    [string]$Tag = "all"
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

New-Item -ItemType Directory -Force -Path $htmlReport, $resultsDir | Out-Null

Set-Location $root
docker build -t $imageName .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

docker run --rm `
    --mount "type=bind,source=$envFile,target=/app/environmentConfig/.env.local,readonly" `
    -e "test_env=$Env" `
    -e "TEST_TAG=$Tag" `
    --mount "type=bind,source=$htmlReport,target=/app/playwright-report" `
    --mount "type=bind,source=$resultsDir,target=/app/test-results" `
    $imageName

$exitCode = $LASTEXITCODE
Write-Host ""
Write-Host "HTML report: $htmlReport\index.html"
exit $exitCode
