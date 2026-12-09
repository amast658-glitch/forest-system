@echo off
chcp 65001 >nul
title 城东街道林业站 · Git 拉取更新系统
cd /d "%~dp0\.."

echo ============================================================
echo   正在从 Git 仓库拉取最新系统代码...
echo   说明：同事发布的动态与图片保存在 data\ 目录，不会被覆盖！
echo ============================================================

git pull
if %errorlevel% neq 0 (
  echo [错误] git pull 失败，请检查网络连接或远程仓库配置。
  pause
  exit /b 1
)

echo.
echo 正在重新构建前端页面...
call npm --prefix frontend install --no-audit --no-fund
call npm --prefix frontend run build
if %errorlevel% neq 0 (
  echo [错误] 前端构建失败，请查看上方日志。
  pause
  exit /b 1
)

echo.
echo 更新成功！请重启大屏服务（或直接重启一体机）生效。
pause
