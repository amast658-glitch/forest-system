@echo off
chcp 65001 >nul
echo ============================================================
echo   城东街道林业站一体机 · 开机自启 / 防火墙 / 定时维护配置
echo   （请右键以「管理员身份运行」本脚本）
echo ============================================================
cd /d "%~dp0\.."

set KIOSK_BAT=%cd%\scripts\start-kiosk.bat
set STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup
set SHORTCUT=%STARTUP_DIR%\城东林业站可视化大屏.lnk

:: 1. 创建开机自启快捷方式
powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('%SHORTCUT%'); $sc.TargetPath = '%KIOSK_BAT%'; $sc.WorkingDirectory = '%cd%'; $sc.WindowStyle = 7; $sc.Save()"
echo [1/3] 已添加开机自启快捷方式：%SHORTCUT%

:: 2. 放行局域网 8780 端口（允许同局域网同事电脑/手机访问 /admin 发动态）
netsh advfirewall firewall delete rule name="ChengdongForestryKiosk8780" >nul 2>nul
netsh advfirewall firewall add rule name="ChengdongForestryKiosk8780" dir=in action=allow protocol=TCP localport=8780 profile=private,domain
echo [2/3] 已在 Windows 防火墙放行局域网 TCP 8780 端口（仅专用/域网络）。

:: 3. 创建每日清晨 07:30 自动重启维护任务（释放 4GB 内存碎片，保障 7x24 流畅）
schtasks /Create /TN "ChengdongForestryDailyReboot" /TR "shutdown /r /f /t 15 /c \"城东林业站一体机每日例行维护重启\"" /SC DAILY /ST 07:30 /F >nul 2>nul
if %errorlevel% equ 0 (
  echo [3/3] 已注册每日 07:30 自动重启维护任务。
) else (
  echo [3/3] 注册定时重启失败（如未以管理员身份运行可忽略，后续手动右键管理员再跑一次即可）。
)

echo.
echo 配置完成！下次开机将自动进入全屏可视化大屏。
if /i "%~1"=="--no-pause" exit /b 0
pause
