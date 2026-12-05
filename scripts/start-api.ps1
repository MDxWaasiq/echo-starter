$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path ".venv\Scripts\Activate.ps1")) {
  Write-Error "Python venv not found. Follow README.md section 3 first."
}
. .\.venv\Scripts\Activate.ps1
uvicorn echo_api.main:app --app-dir services/api --host 127.0.0.1 --port 8000 --reload
