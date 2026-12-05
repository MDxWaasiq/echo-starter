$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$ApiScript = Join-Path $PSScriptRoot "start-api.ps1"
$DesktopScript = Join-Path $PSScriptRoot "start-desktop.ps1"
Start-Process powershell -ArgumentList @("-NoExit", "-ExecutionPolicy", "Bypass", "-File", $ApiScript) -WorkingDirectory $Root
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList @("-NoExit", "-ExecutionPolicy", "Bypass", "-File", $DesktopScript) -WorkingDirectory $Root
