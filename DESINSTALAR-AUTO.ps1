$ErrorActionPreference = "Continue"

$startup = [Environment]::GetFolderPath("Startup")
$lnk = Join-Path $startup "LINO - Servidor.lnk"

if (Test-Path $lnk) {
  Remove-Item $lnk -Force
  Write-Host "Inicio automatico eliminado."
} else {
  Write-Host "No habia inicio automatico instalado."
}

Write-Host "Si el servidor esta corriendo, cierra la ventana 'LINO - Servidor local'."
