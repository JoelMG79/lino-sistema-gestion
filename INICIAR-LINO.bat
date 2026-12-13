@echo off
title LINO - Servidor local (NO CERRAR)
cd /d "%~dp0backend"
if not defined PORT set "PORT=4000"
echo ===============================================================
echo   LINO - Sistema Integral de Gestion Empresarial
echo.
echo   Interfaz web: http://localhost:%PORT%
echo   API REST:     http://localhost:%PORT%/api
echo.
echo   Deja esta ventana abierta mientras uses el sistema.
echo   Para detenerlo: cierra esta ventana o pulsa Ctrl+C.
echo ===============================================================
echo.
call npm run start
if errorlevel 1 (
  echo.
  echo [ERROR] El servidor no pudo iniciar.
  echo Verifica que SQL Server este activo y que exista backend\node_modules.
)
echo.
pause
