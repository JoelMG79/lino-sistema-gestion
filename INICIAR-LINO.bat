@echo off
title LINO - Servidor (NO CERRAR)
cd /d "%~dp0backend"
if not defined PORT set "PORT=4000"
echo ===============================================================
echo   LINO - Sistema Integral de Gestion Empresarial
echo.
echo   Abre en tu navegador:  http://localhost:%PORT%
echo.
echo   Deja esta ventana abierta mientras uses el sistema.
echo   Se cierra con la X o con Ctrl+C.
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
