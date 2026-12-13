@echo off
title LINO - Quitar inicio automatico
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0DESINSTALAR-AUTO.ps1"
echo.
pause
