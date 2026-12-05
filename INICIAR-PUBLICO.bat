@echo off
title LINO - Inicio publico
cd /d "%~dp0"
echo Iniciando LINO (servidor + tunel publico de Cloudflare)...

rem Solo arranca el servidor local si no hay nada escuchando en el puerto 4000
netstat -ano | findstr ":4000" | findstr "LISTENING" >nul
if errorlevel 1 start "LINO - Servidor local (NO CERRAR)" cmd /c "INICIAR-LINO.bat"

start "LINO - Tunel publico (NO CERRAR)" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0INICIAR-TUNEL.ps1"

echo.
echo Listo. La URL publica HTTPS aparece en la ventana "LINO - Tunel publico"
echo y tambien queda guardada en tools\cloudflared.log
echo Ejemplo: https://xxxx-xxxx.trycloudflare.com
echo Deja AMBAS ventanas abiertas. La URL cambia cada vez que se reinicia el tunel.
echo.
pause
