@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 城东街道林业站一体机 · 首次装机一条龙
cd /d "%~dp0\.."

set NPM_MIRROR=https://registry.npmmirror.com

echo ============================================================
echo   城东街道林业站触屏一体机 · 首次装机一键配置
echo   （建议右键选择「以管理员身份运行」，可一并配好自启与防火墙）
echo ============================================================
echo.

:: 1. 检查 Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [未检测到 Node.js]
  echo 请先在本机浏览器打开国内镜像下载并安装 Node.js 20 或 22 LTS (x64 .msi)：
  echo   https://npmmirror.com/mirrors/node/
  echo 安装完成后，重新双击本脚本即可。
  echo.
  pause
  exit /b 1
)
for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
echo [1/4] 已检测到 Node.js 版本：!NODE_VER!

:: 2. 使用国内阿里云镜像安装前端依赖
echo.
echo [2/4] 正在通过国内镜像安装前端依赖（无需翻墙，请稍候）...
call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
if !errorlevel! neq 0 (
  echo [错误] 前端依赖安装失败，请检查一体机网络连接后重试。
  pause
  exit /b 1
)

:: 3. 构建前端静态页面
echo.
echo [3/4] 正在构建大屏与内容发布后台页面...
call npm.cmd --prefix frontend run build
if !errorlevel! neq 0 (
  echo [错误] 前端构建失败，请查看上方报错信息。
  pause
  exit /b 1
)

:: 4. 配置开机自启、防火墙 8780 端口与每日维护重启
echo.
echo [4/4] 正在配置开机自启与局域网访问端口...
net session >nul 2>nul
if !errorlevel! equ 0 (
  call "%~dp0register-autostart.bat" --no-pause
) else (
  echo [提示] 当前未以管理员身份运行，将尝试申请管理员权限以放行局域网 8780 端口和配置开机自启...
  powershell -NoProfile -Command "Start-Process -FilePath '%~dp0register-autostart.bat' -Verb RunAs -Wait"
)

echo.
echo ============================================================
echo   装机配置已完成！即将启动全屏可视化大屏...
echo   提示：连点大屏左上角站徽 5 下可查看局域网扫码发动态二维码
echo ============================================================
timeout /t 2 /nobreak >nul
call "%~dp0start-kiosk.bat"
exit /b 0
