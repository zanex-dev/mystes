param(
    [string]$SuiteHome = (Join-Path $PSScriptRoot '../.suite-home'),
    [int]$Port = 18790,
    [string]$FrontendDir,
    [switch]$Browser,
    [switch]$NoOpen,
    [switch]$Stop,
    [switch]$CreateShortcut
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$pythonExe = & (Join-Path $PSScriptRoot 'find-python.ps1')
if (-not $pythonExe) { exit 1 }
$SuiteHome = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($SuiteHome)
if ($FrontendDir) {
    $FrontendDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($FrontendDir)
}
if ($CreateShortcut) {
    $shell = New-Object -ComObject WScript.Shell
    $desktop = [Environment]::GetFolderPath('Desktop')
    foreach ($item in @(
        @{ Name = 'Mystes.lnk'; Script = 'Mystes.cmd' },
        @{ Name = 'Stop Mystes.lnk'; Script = 'Stop-Mystes.cmd' }
    )) {
        $shortcut = $shell.CreateShortcut((Join-Path $desktop $item.Name))
        $shortcut.TargetPath = Join-Path $PSScriptRoot $item.Script
        $shortcutArgs = @('--home', $SuiteHome)
        if ($item.Script -eq 'Mystes.cmd') {
            $shortcutArgs += @('--port', "$Port")
            if ($FrontendDir) { $shortcutArgs += @('--frontend-dir', $FrontendDir) }
            if ($Browser) { $shortcutArgs += '--browser' }
            if ($NoOpen) { $shortcutArgs += '--no-open' }
        }
        $shortcut.Arguments = ($shortcutArgs | ForEach-Object { '"' + ($_ -replace '(\\+)$', '$1$1') + '"' }) -join ' '
        $shortcut.WorkingDirectory = $repo
        $shortcut.Save()
    }
    Write-Output 'Created Mystes.lnk and Stop Mystes.lnk on the Desktop.'
    return
}
$suiteArgs = @('-B', '-W', 'error::ResourceWarning', '-m', 'shinobu_suite')
if ($Stop) {
    $suiteArgs += @('stop', '--home', $SuiteHome)
} else {
    $suiteArgs += @('app', '--home', $SuiteHome, '--port', "$Port")
    if ($FrontendDir) { $suiteArgs += @('--frontend-dir', $FrontendDir) }
    if ($Browser) { $suiteArgs += '--browser' }
    if ($NoOpen) { $suiteArgs += '--no-open' }
}
Push-Location $repo
try {
    & $pythonExe @suiteArgs
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally { Pop-Location }
