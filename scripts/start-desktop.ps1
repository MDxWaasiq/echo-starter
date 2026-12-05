$ErrorActionPreference = "Stop"
Set-Location (Join-Path (Split-Path -Parent $PSScriptRoot) "apps\desktop")
if (-not (Test-Path "node_modules")) { npm install }
npm run dev
