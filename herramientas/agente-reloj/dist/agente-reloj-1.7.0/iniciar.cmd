@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Agente de reloj local

where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instala Node.js 18 o superior y vuelve a intentar.
  pause
  exit /b 1
)

node servidor.mjs
if errorlevel 1 pause
endlocal
