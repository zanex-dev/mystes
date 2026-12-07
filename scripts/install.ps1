param(
    [string]$SuiteHome = (Join-Path $PSScriptRoot '../.suite-home'),
    [int]$Port = 18790,
    [string]$FrontendDir,
    [switch]$Foreground
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
# Editable installation retains the existing four-sibling repository fallback.
python -B -m pip install --no-deps --no-build-isolation --editable $repo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Push-Location $repo
try {
    python -B -m shinobu_suite init --home $SuiteHome
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($PSBoundParameters.ContainsKey('Port') -or $FrontendDir -or $Foreground) {
        & (Join-Path $PSScriptRoot 'start.ps1') -SuiteHome $SuiteHome -Port $Port -FrontendDir $FrontendDir -Foreground:$Foreground
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
} finally { Pop-Location }
