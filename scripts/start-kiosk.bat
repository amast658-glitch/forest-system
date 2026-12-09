@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0\.."
set "ROOT_DIR=%cd%"

set PORT=8780
set KIOSK_URL=http://127.0.0.1:%PORT%
set EDGE_PROFILE=%LOCALAPPDATA%\ChengdongForestryKioskEdge
set NPM_MIRROR=https://registry.npmmirror.com

:: 优先使用随绿色包自带的 runtime\node\ (完整 Node+npm) 或 runtime\node.exe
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
  echo 请使用移动硬盘绿色包，或在一体机安装 Node.js 20/22 LTS：
  echo   https://npmmirror.com/mirrors/node/
  pause
  exit /b 1
)

if not exist "%ROOT_DIR%\frontend\dist\index.html" (
  echo [提示] 检测到尚未构建前端页面，正在通过国内镜像自动安装并构建...
  call npm.cmd --prefix frontend install --registry=%NPM_MIRROR% --no-audit --no-fund
  if !errorlevel! neq 0 (
    echo [错误] 依赖安装失败，请检查网络连接。
    pause
    exit /b 1
  )
  call npm.cmd --prefix frontend run build
  if !errorlevel! neq 0 (
    echo [错误] 前端构建失败，请查看上方日志。
    pause
    exit /b 1
  )
)

:: 1. 检查本地服务是否已运行，未运行则在最小化窗口直接启动 node.exe
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 '%KIOSK_URL%/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
if !errorlevel! neq 0 (
  start "ChengdongForestryServer" /min /D "%ROOT_DIR%" "!NODE_EXE!" server\index.mjs
  echo 正在等待本地服务就绪...
  for /l %%i in (1,1,15) do (
    powershell -NoProfile -Command "Start-Sleep -Milliseconds 500; try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 '%KIOSK_URL%/api/health'; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }"
    if !errorlevel! equ 0 goto :launch_edge
  )
)

:launch_edge
:: 2. 定位 Windows 10 自带的 Microsoft Edge
set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE_EXE%" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if not exist "%EDGE_EXE%" (
  echo [提示] 未在默认目录找到 Edge，使用系统默认浏览器打开...
  start "" "%KIOSK_URL%"
  exit /b 0
)

:: 3. 以全屏展亭（Kiosk）模式启动，禁用双指缩放与手势翻页
start "" "%EDGE_EXE%" ^
  --kiosk "%KIOSK_URL%" ^
  --edge-kiosk-type=fullscreen ^
  --user-data-dir="%EDGE_PROFILE%" ^
  --no-first-run ^
  --no-default-browser-check ^
  --disable-pinch ^
  --overscroll-history-navigation=0 ^
  --disable-features=TranslateUI

exit /b 0
