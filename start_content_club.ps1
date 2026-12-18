$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) { throw "Virtual environment missing at .venv" }
if (-not $env:APP_URL) { $env:APP_URL = "http://127.0.0.1:8000" }
& $py manage.py check
& $py manage.py showmigrations --plan | Select-Object -First 20
Write-Host ""
Write-Host "Homepage     http://127.0.0.1:8000/"
Write-Host "Landing      http://127.0.0.1:8000/lp/content-club/"
Write-Host "Classic      http://127.0.0.1:8000/classic/"
Write-Host "Login        http://127.0.0.1:8000/login/"
Write-Host "Admin        http://127.0.0.1:8000/admin-portal/dashboard/"
Write-Host "Employee     http://127.0.0.1:8000/employee/dashboard/"
Write-Host "Client       http://127.0.0.1:8000/client/dashboard/"
Write-Host "Django admin http://127.0.0.1:8000/admin/"
& $py manage.py runserver 127.0.0.1:8000
