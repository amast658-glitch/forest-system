@echo off
chcp 65001 >nul
title Chengdong Forestry Kiosk - Pack Portable USB Bundle
cd /d "%~dp0\.."

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not found on this dev machine.
  pause
  exit /b 1
)

node scripts\pack-portable.mjs
if %errorlevel% neq 0 (
  pause
  exit /b 1
)

if /i "%~1"=="--no-pause" exit /b 0
pause
