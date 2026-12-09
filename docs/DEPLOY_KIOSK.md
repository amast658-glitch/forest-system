# 城东街道林业站一体机 · 装机部署与长期维护指南

本指南针对现场一体机配置（`i5-4200M` / `4GB RAM` / `128GB SSD` / `HD 4600` / `Win10 Pro 22H2` / `4K 触控屏` / 无翻墙外网）编写。

---

## 一、推荐的 Git 远程托管（无需翻墙）

由于一体机及国内办公环境无法翻墙，建议将本仓库推送至 **Gitee（码云）** 私有仓库：

```powershell
# 在开发机项目根目录执行
git remote add origin https://gitee.com/你的账号/chengdong-forestry-kiosk.git
git push -u origin main
```

---

## 二、一体机装机步骤（形态 A：本机运行 + 局域网发文）

### 方式一：首次移动硬盘线下部署 + 后续 Gitee 一键更新（最推荐）

1. **在开发机一键打包**：双击运行 `scripts\pack-portable.bat`（或 `npm run pack:portable`），会在 `release\chengdong-forestry-kiosk-portable\` 生成完整目录：
   - 内置完整绿色版 `runtime\node\`（含 `node.exe` + `npm.cmd`，一体机**无需安装 Node.js**）；
   - 内置已装好的 `frontend\node_modules\` 与已编译 `frontend\dist\`（**首次开机零下载，3 秒进大屏**）；
   - 内置干净的 `.git` 仓库且 `origin` 已自动指向 **Gitee 仓库**（`https://gitee.com/amast_yuan/forestry-kiosk.git`），工作区完全干净；
   - **不含 `data\`**，不带任何开发机隐私凭据。
2. **首次线下拷到一体机**：通过移动硬盘将 `chengdong-forestry-kiosk-portable` 复制到一体机 `C:\chengdong-forestry-kiosk`。
3. **配自启并启动**：
   - 进入 `scripts\`，右键（触屏长按 2 秒）`register-autostart.bat` → **以管理员身份运行**（配好开机自启 + 放行局域网 8780 端口 + 每日 07:30 维护重启）；
   - 双击 `scripts\start-kiosk.bat` 即可 3 秒进入全屏大屏。
4. **后续通过 Gitee 仓库一键更新**：
   - 在一体机装一次 **Git for Windows**（国内镜像：`https://registry.npmmirror.com/binary.html?path=git-for-windows/`，或把便携版 PortableGit 解压放入 `runtime\git\`）；
   - 以后改完代码推到 Gitee，在一体机（或向日葵远程）双击 `scripts\sync-update.bat` 即可自动 `git pull` → 智能判断依赖变化 → 使用自带 `runtime\node\` 极速重新构建 → 自动重启服务，同事已发布的 `data\` 数据 **100% 自动保留**！

---

### 方式二：在一体机直连 Gitee 源码部署（适合后续用 `sync-update.bat` 一键拉取更新）

### 第 1 步：在一体机安装 Node.js LTS
1. 在国内镜像站（如 `https://npmmirror.com/mirrors/node/` 或 Node 官网）下载 **Node.js 20 LTS 或 22 LTS (Windows x64 .msi)** 并默认下一步安装。
2. 如需通过 Git 更新，也可顺手安装 Git for Windows（或直接通过向日葵拷贝代码压缩包）。

### 第 2 步：拉取代码并一键首次装机
1. 在一体机从 Gitee 克隆代码（或在浏览器直接下载 ZIP 解压）到例如 `C:\chengdong-forestry-kiosk`：
   ```powershell
   git clone https://gitee.com/amast_yuan/forestry-kiosk.git C:\chengdong-forestry-kiosk
   ```
2. 进入 `scripts\` 目录，找到 **`first-install.bat`**，**右键（触屏长按 2 秒）选择「以管理员身份运行」**。
   - 该脚本会自动完成全套流程：**通过国内阿里云镜像装依赖（无需翻墙）→ 构建页面 → 注册开机自启 → 放行局域网 8780 端口 → 注册每日 07:30 维护重启 → 自动全屏启动大屏**！

> 备选：如果不想在一体机装依赖，也可在开发机执行 `npm run build` 后把整个目录（含 `frontend\dist\`）通过向日葵拷到一体机，然后管理员运行一次 `scripts\register-autostart.bat` 即可。

### 第 3 步：4K 屏幕显示优化（强烈建议检查）
1. 在一体机桌面空白处右键 → **显示设置**。
2. 由于 `Intel HD 4600` 核显与 `4GB` 系统内存共享显存：
   - **最佳流畅方案**：将显示分辨率调整为 **`1920 × 1080`**，缩放设为 **`100%`**（展厅 1–2 米观感依然非常清晰，核显和内存占用减半，动画最顺滑）。
   - 如果希望保留 `3840 × 2160`（4K），请将 Windows 缩放比例设为 **`200%`**，我们的前端同样完美自适应。
3. 电源与睡眠设置：控制面板 → 电源选项 → 关闭“自动睡眠”和“自动关闭显示器”（系统已内置待机防烧屏轮播屏保）。

### 第 4 步：日常操作与安全退出
- 双击运行 `scripts\start-kiosk.bat`，等待 2 秒后 Microsoft Edge 会自动全屏无边框进入大屏。
- **如何安全退出全屏**：外接键盘按 `Alt + F4`；或用手指**连续快速点击左上角「城东街道林业站」圆形站徽 5 下**，打开隐藏维护窗口查看局域网后台地址、二维码或进入后台。

---

## 三、日常更新与数据安全

- **系统代码更新**：你改完代码推到 Gitee 后，在一体机（通过向日葵远程）双击 `scripts\sync-update.bat` 即可拉取更新。
- **数据零丢失保障**：
  - 同事发布的所有动态、成果、流程、口令及照片均保存在 `data\` 目录（`content.json`、`auth.json`、`uploads\`）。
  - `.gitignore` 已忽略 `data\`，**`git pull` 绝不会覆盖同事已发布的数据**。
  - 每次后台保存数据时，服务端会自动在 `data\backups\` 保留最近 15 份历史快照，防止误删。

---

## 四、未来平滑升级到「形态 B（云服务器公网版）」

如果后期需要同事在林场外出时用 4G/5G 手机流量随时发动态：
1. 采购任意一台国内入门级轻量服务器（阿里云/腾讯云 2核2G 即可，支持 Node.js 18+）；
2. 将同一个 Git 仓库拉到服务器，运行 `npm run build` 和 `PORT=8780 node server/index.mjs`（配合 systemd 或 pm2 守护）；
3. 把一体机 `scripts\start-kiosk.bat` 里的 `KIOSK_URL` 从 `http://127.0.0.1:8780` 改成云服务器网址即可，**前后端代码一行不用改**！
