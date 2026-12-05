$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "== ECHO setup ==" -ForegroundColor Cyan
if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw "Python launcher 'py' was not found. Install Python 3.10+ and enable the launcher." }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js was not found. Install Node.js 22 LTS or newer." }
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env"; Write-Host "Created .env. Add your DEEPGRAM_API_KEY before live transcription." -ForegroundColor Yellow }
if (-not (Test-Path ".venv\Scripts\Activate.ps1")) { py -3 -m venv .venv }
. .\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r services\api\requirements.txt
Push-Location apps\desktop
npm install
Pop-Location
Write-Host "Setup complete. Start the API and desktop app using scripts\start-api.ps1 and scripts\start-desktop.ps1." -ForegroundColor Green
