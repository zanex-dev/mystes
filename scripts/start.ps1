param(
    [string]$SuiteHome = (Join-Path $PSScriptRoot '../.suite-home'),
    [int]$Port = 18790,
    [string]$FrontendDir,
    [switch]$Foreground
)
$ErrorActionPreference = 'Stop'
$SuiteHome = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($SuiteHome)
if ($FrontendDir) {
    $FrontendDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($FrontendDir)
}
$suiteArgs = @('-B', '-m', 'shinobu_suite', 'start', '--home', $SuiteHome, '--port', "$Port")
if ($FrontendDir) { $suiteArgs += @('--frontend-dir', $FrontendDir) }
if ($Foreground) { $suiteArgs += '--foreground' }
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    python @suiteArgs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally { Pop-Location }
