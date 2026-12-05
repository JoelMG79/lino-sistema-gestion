$ErrorActionPreference = "Continue"
$desktop = [Environment]::GetFolderPath("Desktop")
$urlFile = Join-Path $desktop "LINO-URL.txt"

Write-Host "=== LINO · Apagando ==="

# Tunel publico
Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

# Servidor web (puerto 4000) y sus procesos hijos
$conns = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue
foreach ($pidServidor in ($conns.OwningProcess | Sort-Object -Unique)) {
  taskkill /PID $pidServidor /T /F 2>$null | Out-Null
}

# Ventanas de comando que pudieron quedar esperando
taskkill /FI "WINDOWTITLE eq LINO - Servidor (NO CERRAR)*" /F 2>$null | Out-Null
taskkill /FI "WINDOWTITLE eq LINO - Servidor local (NO CERRAR)*" /F 2>$null | Out-Null
taskkill /FI "WINDOWTITLE eq LINO - Tunel publico (NO CERRAR)*" /F 2>$null | Out-Null

Set-Content -Path $urlFile -Value "LINO esta apagado. Usa el icono 'LINO - ENCENDER' para iniciarlo." -Encoding UTF8

Write-Host "LINO apagado. SQL Server sigue activo (servicio de Windows), asi que la base queda lista."
