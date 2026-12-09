@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title 城东街道林业站 · 从 Gitee 仓库一键更新系统
cd /d "%~dp0\.."
set "ROOT_DIR=%cd%"
set NPM_MIRROR=https://registry.npmmirror.com

:: 优先挂载绿色包自带的 Node+npm 与便携 Git（如存在）
if exist "%ROOT_DIR%\runtime\node\node.exe" set "PATH=%ROOT_DIR%\runtime\node;%PATH%"
if exist "%ROOT_DIR%\runtime\git\cmd\git.exe" set "PATH=%ROOT_DIR%\runtime\git\cmd;%PATH%"

echo ============================================================
echo   城东街道林业站 · 从 Gitee 仓库拉取更新并自动构建
echo   安全提示：同事发布的动态与照片在 data\ 目录，绝不会被覆盖！
echo ============================================================
echo.

where git >nul 2>nul
if !errorlevel! neq 0 (
  echo [未检测到 Git]
  echo 若要在一体机直接通过 Gitee 仓库拉取更新，请先安装 Git for Windows（仅需装一次）：
  echo   国内镜像下载：https://registry.npmmirror.com/binary.html?path=git-for-windows/
  echo 或将便携版 PortableGit 解压放入本项目的 runtime\git\ 目录。
  echo.
  pause
  exit /b 1
)

where node >nul 2>nul
if !errorlevel! neq 0 (
  echo [错误] 未检测到自带 runtime\node\ 或系统 Node.js。
  pause
  exit /b 1
)

:: 记录更新前的依赖清单版本，避免没加新包时重复跑 npm install
set "OLD_LOCK="
for /f "delims=" %%h in ('git rev-parse HEAD:frontend/package-lock.json 2^>nul') do set "OLD_LOCK=%%h"

echo [1/3] 正在从远程仓库拉取最新代码...
git pull --ff-only
if !errorlevel! neq 0 (
  echo [错误] git pull 失败，请检查一体机网络连接或是否手动改过系统源码文件。
  pause
  exit /b 1
)

set "NEW_LOCK="
for /f "delims=" %%h in ('git rev-parse HEAD:frontend/package-lock.json 2^>nul') do set "NEW_LOCK=%%h"

echo.
if not exist "%ROOT_DIR%\frontend\node_modules" (
  echo [2/3] 首次检测到缺少前端依赖，正在通过国内镜像安装...
  call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
  if !errorlevel! neq 0 (
    echo [错误] 前端依赖安装失败。
    pause
    exit /b 1
  )
) else if not "!OLD_LOCK!"=="!NEW_LOCK!" (
  echo [2/3] 检测到依赖清单有更新，正在通过国内镜像增量同步...
  call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
  if !errorlevel! neq 0 (
    echo [错误] 前端依赖更新失败。
    pause
    exit /b 1
  )
) else (
  echo [2/3] 前端依赖无变化，跳过安装，直接极速构建...
)

echo.
echo [3/3] 正在重新构建前端页面...
call npm.cmd --prefix frontend run build
if !errorlevel! neq 0 (
  echo [错误] 前端构建失败，请查看上方日志。
  pause
  exit /b 1
)

:: 重启后台服务（如后端代码有更新，确保立即加载新版 server\index.mjs）
echo.
echo 正在平滑重启本地大屏服务...
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*server*index.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
timeout /t 1 /nobreak >nul
start "ChengdongForestryServer" /min /D "%ROOT_DIR%" node server\index.mjs

echo.
echo ============================================================
echo   更新完成！大屏服务已重启生效。
echo   提示：若大屏页面已打开，刷新页面（或连点徽标5下点重载）即可看到最新界面。
echo ============================================================
pause
