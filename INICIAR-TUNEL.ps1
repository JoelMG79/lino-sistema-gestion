$ErrorActionPreference = "Continue"
$exe = Join-Path $PSScriptRoot "tools\cloudflared.exe"
$log = Join-Path $PSScriptRoot "tools\cloudflared.log"
Write-Host "Tunel publico de LINO - no cierres esta ventana"
& $exe tunnel --url http://localhost:4000 --no-autoupdate --protocol http2 2>&1 | Tee-Object -FilePath $log
