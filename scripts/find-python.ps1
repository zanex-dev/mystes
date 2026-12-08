# Shared by the Windows entry points; return only a validated executable path.
$ErrorActionPreference = 'Continue' # Unavailable launcher versions are failed probes.
$repo = Split-Path $PSScriptRoot -Parent
$candidates = @((Join-Path $repo '.venv\Scripts\python.exe'))
if ($env:VIRTUAL_ENV) { $candidates += Join-Path $env:VIRTUAL_ENV 'Scripts\python.exe' }
$launcher = Get-Command py.exe -CommandType Application -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -notlike '*\WindowsApps\*' } | Select-Object -First 1
$probes = @($candidates | ForEach-Object { @{ Exe = $_; Prefix = @() } })
if ($launcher) { $probes += @{ Exe = $launcher.Source; Prefix = @('-3.15') } }
$probes += @(Get-Command python.exe -All -CommandType Application -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -notlike '*\WindowsApps\*' } |
    ForEach-Object { @{ Exe = $_.Source; Prefix = @() } })
if ($launcher) { $probes += @{ Exe = $launcher.Source; Prefix = @('-3') } }
foreach ($probe in $probes) {
    if (-not (Test-Path -LiteralPath $probe.Exe -PathType Leaf)) { continue }
    $prefix = $probe.Prefix
    $found = & $probe.Exe @prefix -B -W error::ResourceWarning -c 'import sys; sys.exit(1) if sys.version_info < (3, 15) else print(sys.executable)' 2>$null
    if ($LASTEXITCODE -eq 0 -and $found) {
        Write-Output ([string]($found | Select-Object -Last 1)).Trim()
        exit 0
    }
}
[Console]::Error.WriteLine('Python 3.15+ is required. Install Python 3.15+ or activate a compatible virtual environment.')
exit 1
