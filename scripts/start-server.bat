@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 城东街道林业站 · 后端服务 (端口 8780)
cd /d "%~dp0\.."
set "ROOT_DIR=%cd%"

set NPM_MIRROR=https://registry.npmmirror.com

set "NODE_EXE="
if exist "%ROOT_DIR%\runtime\node\node.exe" (
  set "PATH=%ROOT_DIR%\runtime\node;%PATH%"
  set "NODE_EXE=%ROOT_DIR%\runtime\node\node.exe"
)
if not defined NODE_EXE if exist "%ROOT_DIR%\runtime\node.exe" set "NODE_EXE=%ROOT_DIR%\runtime\node.exe"
if not defined NODE_EXE (
  for /f "delims=" %%p in ('where node 2^>nul') do if not defined NODE_EXE set "NODE_EXE=%%p"
)

if not defined NODE_EXE (
  echo [错误] 未检测到自带的 runtime\node\node.exe，也未检测到系统已安装 Node.js。
  echo 国内下载地址：https://npmmirror.com/mirrors/node/
  pause
  exit /b 1
)

if not exist "%ROOT_DIR%\frontend\dist\index.html" (
  echo [提示] 检测到尚未构建前端页面，正在通过国内镜像自动安装并构建...
  call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
  call npm.cmd --prefix frontend run build
)

set PORT=8780
echo 正在使用运行环境：!NODE_EXE!
echo 正在启动城东街道林业站可视化与内容发布服务...
"!NODE_EXE!" server\index.mjs
pause
