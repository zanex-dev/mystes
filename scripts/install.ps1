param(
    [string]$SuiteHome = (Join-Path $PSScriptRoot '../.suite-home'),
    [int]$Port = 18790,
    [string]$FrontendDir,
    [switch]$Foreground
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$pythonExe = & (Join-Path $PSScriptRoot 'find-python.ps1')
if (-not $pythonExe) { exit 1 }
& $pythonExe -B -W error::ResourceWarning -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('pip') else 1)"
if ($LASTEXITCODE -ne 0) {
    [Console]::Error.WriteLine('pip is required. Run the selected Python with -m ensurepip, then retry.')
    exit 1
}
$SuiteHome = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($SuiteHome)
if ($FrontendDir) { $FrontendDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($FrontendDir) }
& $pythonExe -B -W error::ResourceWarning -m pip install --no-deps --no-build-isolation --editable $repo
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Push-Location $repo
try {
    & $pythonExe -B -W error::ResourceWarning -m shinobu_suite init --home $SuiteHome
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($PSBoundParameters.ContainsKey('Port') -or $PSBoundParameters.ContainsKey('FrontendDir') -or $Foreground) {
        if ($Foreground) {
            & (Join-Path $PSScriptRoot 'start.ps1') -SuiteHome $SuiteHome -Port $Port -FrontendDir $FrontendDir -Foreground
        } else {
            & (Join-Path $PSScriptRoot 'app.ps1') -SuiteHome $SuiteHome -Port $Port -FrontendDir $FrontendDir
        }
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
} finally { Pop-Location }
