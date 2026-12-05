$ErrorActionPreference = "Stop"
$bat = Join-Path $PSScriptRoot "INICIAR-LINO.bat"
if (-not (Test-Path $bat)) { throw "No se encontro INICIAR-LINO.bat junto a este script." }

# Metodo sin permisos de administrador: acceso directo en Inicio > Programs > Startup
$startup = [Environment]::GetFolderPath("Startup")
$lnk = Join-Path $startup "LINO - Servidor.lnk"
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($lnk)
$shortcut.TargetPath = $bat
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.WindowStyle = 1
$shortcut.Description = "LINO - Sistema Integral de Gestion Empresarial"
$shortcut.Save()

Write-Host ""
Write-Host "LISTO: LINO se iniciara automaticamente al iniciar sesion en Windows."
Write-Host "Acceso directo creado en: $startup"
Write-Host "Abre http://localhost:4000 en tu navegador."
Write-Host "Si quieres detenerlo, cierra la ventana negra del servidor."
