@echo off
chcp 65001 >nul
title 城东街道林业站 · 后端服务 (端口 8780)
cd /d "%~dp0\.."

set NPM_MIRROR=https://registry.npmmirror.com

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 20/22 LTS 版本。
  echo 国内下载地址：https://npmmirror.com/mirrors/node/
  pause
  exit /b 1
)

if not exist "frontend\dist\index.html" (
  echo [提示] 检测到尚未构建前端页面，正在通过国内镜像自动安装并构建...
  call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
  call npm.cmd --prefix frontend run build
)

set PORT=8780
echo 正在启动城东街道林业站可视化与内容发布服务...
node server\index.mjs
pause
