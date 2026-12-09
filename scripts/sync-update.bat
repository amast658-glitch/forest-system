@echo off
chcp 65001 >nul
title 城东街道林业站 · 拉取并更新系统
cd /d "%~dp0\.."

set NPM_MIRROR=https://registry.npmmirror.com

echo ============================================================
echo   正在拉取最新系统代码并重新构建...
echo   说明：同事发布的动态与图片保存在 data\ 目录，不会被覆盖！
echo ============================================================

if exist ".git" (
  git pull
  if %errorlevel% neq 0 (
    echo [错误] git pull 失败，请检查网络连接或远程仓库配置。
    pause
    exit /b 1
  )
) else (
  echo [提示] 当前目录非 Git 仓库（可能为压缩包解压），跳过 git pull，直接安装并构建。
)

echo.
echo 正在通过国内镜像检查依赖并重新构建前端页面...
call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
if %errorlevel% neq 0 (
  echo [错误] 前端依赖安装失败，请查看上方日志。
  pause
  exit /b 1
)

call npm.cmd --prefix frontend run build
if %errorlevel% neq 0 (
  echo [错误] 前端构建失败，请查看上方日志。
  pause
  exit /b 1
)

echo.
echo 更新成功！请重启大屏服务（或直接重启一体机）生效。
pause
