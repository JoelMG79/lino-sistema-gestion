$ErrorActionPreference = "Continue"
$root = $PSScriptRoot
$log = Join-Path $root "tools\cloudflared.log"
$publicBat = Join-Path $root "INICIAR-PUBLICO.bat"
$desktop = [Environment]::GetFolderPath("Desktop")
$urlFile = Join-Path $desktop "LINO-URL.txt"

Write-Host "=== LINO · Encendiendo ==="

# 1) SQL Server (servicio de Windows; no necesita ventana)
$svc = Get-Service MSSQLSERVER -ErrorAction SilentlyContinue
if ($svc -and $svc.Status -ne "Running") {
  Start-Service MSSQLSERVER -ErrorAction SilentlyContinue
  Write-Host "SQL Server iniciado."
} elseif ($svc) {
  Write-Host "SQL Server: ya activo."
}

# 2) Forzar tunel nuevo (asi la URL siempre es vigente)
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Remove-Item $log -Force -ErrorAction SilentlyContinue

# 3) Servidor + tunel, lanzados desde Explorer para que no dependan de esta ventana
Start-Process explorer.exe -ArgumentList "`"$publicBat`""
Write-Host "Servidor y tunel iniciandonos..."

# 4) Esperar la URL publica y abrirla en el navegador
$deadline = (Get-Date).AddSeconds(75)
$url = $null
$fallo = $false
do {
  Start-Sleep -Seconds 2
  $texto = Get-Content $log -Raw -ErrorAction SilentlyContinue
  if ($texto -match '429|provisioning failed') { $fallo = $true; break }
  if (-not (Get-Process cloudflared -ErrorAction SilentlyContinue)) { $fallo = $true; break }
  if ($texto) {
    $m = [regex]::Match($texto, 'https://[a-z0-9-]+\.trycloudflare\.com')
    if ($m.Success) { $url = $m.Value }
  }
} until ($url -or (Get-Date) -gt $deadline)

if ($fallo) {
  Write-Host "Cloudflare rechazo el tunel (429 / demasiadas solicitudes). Espera unos minutos y vuelve a dar clic en ENCENDER."
  Write-Host "Mientras tanto la pagina local funciona en: http://localhost:4000"
}

if ($url -and -not $fallo) {
  # Esperar a que el DNS propague y la pagina responda de verdad
  $listo = $false
  $deadline2 = (Get-Date).AddSeconds(90)
  do {
    try {
      $r = Invoke-WebRequest -Uri ($url.TrimEnd("/") + "/api/salud") -UseBasicParsing -TimeoutSec 8 -ErrorAction Stop
      if ($r.StatusCode -eq 200) { $listo = $true }
    } catch { Start-Sleep -Seconds 3 }
  } until ($listo -or (Get-Date) -gt $deadline2)

  if ($listo) {
    Set-Content -Path $urlFile -Value $url -Encoding UTF8
    Start-Process $url
    Write-Host "LISTO: $url"
    Write-Host "La URL tambien quedo en tu escritorio: LINO-URL.txt"
  } else {
    Write-Host "El tunel esta activo pero el DNS aun no responde. La URL es: $url"
    Write-Host "Prueba el icono 'LINO - VER URL' en unos minutos o revisa: $log"
  }
} else {
  Write-Host "No se pudo leer la URL. Revisa: $log"
}
