import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT_DIR, 'release', 'chengdong-forestry-kiosk-portable')
const ZIP_FILE = path.join(ROOT_DIR, 'release', 'chengdong-forestry-kiosk-portable.zip')

console.log('============================================================')
console.log('  正在生成【移动硬盘绿色免安装包】（含独立 runtime\\node.exe）')
console.log('  特点：一体机无需装 Node.js / Git / npm，拷过去 3 秒启动')
console.log('  安全：打包故意不含 data\\，覆盖升级绝不丢失同事已发布数据')
console.log('============================================================')
console.log()

console.log(`[1/4] 检测到本机 Node.js: ${process.version} (${process.arch})`)
console.log(`      可执行文件: ${process.execPath}`)
if (process.arch !== 'x64') {
  console.warn(`[警告] 当前 Node 架构为 ${process.arch}，目标一体机为 x64，请确认兼容性！`)
}

console.log('\n[2/4] 正在构建最新前端静态文件...')
execSync('npm.cmd --prefix frontend run build', {
  cwd: ROOT_DIR,
  stdio: 'inherit',
})

console.log(`\n[3/4] 正在组装绿色免安装目录: ${OUT_DIR}`)
fs.rmSync(OUT_DIR, { recursive: true, force: true })
fs.mkdirSync(path.join(OUT_DIR, 'runtime'), { recursive: true })
fs.mkdirSync(path.join(OUT_DIR, 'server'), { recursive: true })
fs.mkdirSync(path.join(OUT_DIR, 'frontend', 'dist'), { recursive: true })
fs.mkdirSync(path.join(OUT_DIR, 'scripts'), { recursive: true })
fs.mkdirSync(path.join(OUT_DIR, 'docs'), { recursive: true })

// 复制绿色版 node.exe
fs.copyFileSync(process.execPath, path.join(OUT_DIR, 'runtime', 'node.exe'))

// 复制零依赖后端、已编译前端与文档
fs.cpSync(path.join(ROOT_DIR, 'server'), path.join(OUT_DIR, 'server'), { recursive: true })
fs.cpSync(path.join(ROOT_DIR, 'frontend', 'dist'), path.join(OUT_DIR, 'frontend', 'dist'), {
  recursive: true,
})
fs.cpSync(path.join(ROOT_DIR, 'docs'), path.join(OUT_DIR, 'docs'), { recursive: true })
fs.copyFileSync(path.join(ROOT_DIR, 'README.md'), path.join(OUT_DIR, 'README.md'))
fs.copyFileSync(path.join(ROOT_DIR, 'package.json'), path.join(OUT_DIR, 'package.json'))

// 复制一体机所需 bat 脚本（强制保证 CRLF 行尾）
for (const bat of ['start-kiosk.bat', 'start-server.bat', 'register-autostart.bat']) {
  const src = fs.readFileSync(path.join(ROOT_DIR, 'scripts', bat), 'utf8')
  const crlf = src.replace(/\r?\n/g, '\r\n')
  fs.writeFileSync(path.join(OUT_DIR, 'scripts', bat), crlf, 'utf8')
}

// 写入根目录傻瓜式说明文件
const guideText = [
  '================================================================',
  '  城东街道林业站触屏一体机 · 移动硬盘绿色免安装包使用说明',
  '================================================================',
  '',
  '本文件夹已内置绿色版运行环境（runtime\\node.exe）及编译好的大屏程序，',
  '一体机上【不需要安装 Node.js】【不需要安装 Git】【不需要联网装依赖】！',
  '',
  '【首次部署只需 3 步】',
  '1. 将整个文件夹复制到一体机 C 盘，例如：C:\\chengdong-forestry-kiosk',
  '2. 进入 scripts\\ 目录，长按/右键「register-autostart.bat」',
  '   选择【以管理员身份运行】（一次性配好开机自启 + 放行局域网 8780 端口 + 每日 07:30 维护重启）',
  '3. 双击 scripts\\「start-kiosk.bat」，3 秒即可全屏进入可视化大屏！',
  '',
  '【后续系统升级】',
  '直接把新版绿色包里的所有文件覆盖复制到 C:\\chengdong-forestry-kiosk 即可。',
  '说明：本包故意不包含 data\\ 目录，同事在后台发布的动态、图片和口令',
  '全部安全保存在一体机原 data\\ 目录中，覆盖升级绝不丢失数据！',
  '',
  '【同事发动态入口】',
  '在大屏左上角圆形「城东街道林业站」徽标上连续快速点击 5 下，',
  '会弹出二维码和局域网后台地址，同局域网手机扫码或电脑打开即可发文。',
  '初始默认管理口令：cdly2026（登录后请在「站点与运维」中修改）。',
  '',
].join('\r\n')
fs.writeFileSync(
  path.join(OUT_DIR, '双击前必读-移动硬盘部署说明.txt'),
  `\uFEFF${guideText}`,
  'utf8'
)

// 生成 ZIP 压缩包
console.log(`\n[4/4] 正在生成便携 ZIP 压缩包: ${ZIP_FILE}`)
if (fs.existsSync(ZIP_FILE)) fs.unlinkSync(ZIP_FILE)
execFileSync(
  'powershell',
  [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path '${OUT_DIR}' -DestinationPath '${ZIP_FILE}' -Force`,
  ],
  { stdio: 'inherit' }
)

const nodeMB = (fs.statSync(path.join(OUT_DIR, 'runtime', 'node.exe')).size / 1024 / 1024).toFixed(1)
const zipMB = (fs.statSync(ZIP_FILE).size / 1024 / 1024).toFixed(1)

console.log('\n============================================================')
console.log('  绿色免安装包已生成完成！')
console.log(`  · 绿色文件夹（直接拖入移动硬盘）：${OUT_DIR}`)
console.log(`  · 便携压缩包（适合向日葵传文件）：${ZIP_FILE} (${zipMB} MB)`)
console.log(`  · 内置独立运行环境：runtime\\node.exe (${nodeMB} MB, ${process.version} ${process.arch})`)
console.log('============================================================')
