$ErrorActionPreference = "Stop"
$bat = Join-Path $PSScriptRoot "INICIAR-PUBLICO.bat"
if (-not (Test-Path $bat)) { throw "No se encontro INICIAR-PUBLICO.bat" }
$startup = [Environment]::GetFolderPath("Startup")
$lnk = Join-Path $startup "LINO - Servidor.lnk"
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($lnk)
$shortcut.TargetPath = $bat
$shortcut.WorkingDirectory = $PSScriptRoot
$shortcut.WindowStyle = 1
$shortcut.Description = "LINO - Servidor + tunel publico"
$shortcut.Save()
Write-Host "LISTO: al iniciar sesion se levantan el sistema y el tunel publico."
Write-Host "La URL HTTPS aparece en la ventana 'LINO - Tunel publico'."
