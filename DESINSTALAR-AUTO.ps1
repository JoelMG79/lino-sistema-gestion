$ErrorActionPreference = "Continue"
$startup = [Environment]::GetFolderPath("Startup")
$lnk = Join-Path $startup "LINO - Servidor.lnk"
if (Test-Path $lnk) { Remove-Item $lnk -Force; Write-Host "Acceso directo de inicio eliminado." }
else { Write-Host "No habia inicio automatico instalado." }
Write-Host "Para detener el servidor ahora, cierra la ventana negra 'LINO - Servidor'."
