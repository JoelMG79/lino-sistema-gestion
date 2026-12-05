$ErrorActionPreference = "Continue"
$log = Join-Path $PSScriptRoot "tools\cloudflared.log"
$texto = Get-Content $log -Raw -ErrorAction SilentlyContinue
$m = if ($texto) { [regex]::Match($texto, 'https://[a-z0-9-]+\.trycloudflare\.com') } else { $null }
if ($m -and $m.Success) {
  Start-Process $m.Value
  Write-Host "Abriendo: $($m.Value)"
} else {
  Write-Host "Todavia no hay URL. Usa el icono 'LINO - ENCENDER'."
}
