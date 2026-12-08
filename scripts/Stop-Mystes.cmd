@echo off
setlocal
cd /d "%~dp0.."
set "PY_EXE="
for /f "usebackq delims=" %%I in (`""%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0find-python.ps1""`) do set "PY_EXE=%%I"
if not defined PY_EXE (
    set "RC=1"
    goto failed
)
"%PY_EXE%" -B -W error::ResourceWarning -m shinobu_suite stop --home "%~dp0..\.suite-home" %*
set "RC=%errorlevel%"
if "%RC%"=="0" exit /b 0
:failed
echo [Mystes] stop failed (exit %RC%).
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "if (-not [Console]::IsInputRedirected) { Add-Type -Name NativeConsole -Namespace Mystes -MemberDefinition ('[DllImport(' + [char]34 + 'kernel32.dll' + [char]34 + ')] public static extern uint GetConsoleProcessList(uint[] ids, uint count);'); $ids = New-Object uint32[] 16; $count = [Mystes.NativeConsole]::GetConsoleProcessList($ids, 16); if ($count -gt 0 -and $count -le 2) { Write-Host 'Press any key to close...'; [void][Console]::ReadKey($true) } }"
exit /b %RC%
