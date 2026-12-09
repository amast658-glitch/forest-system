import fs from 'node:fs'
import path from 'node:path'
import { execFileSync, execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT_DIR, 'release', 'chengdong-forestry-kiosk-portable')
const OLD_ZIP = path.join(ROOT_DIR, 'release', 'chengdong-forestry-kiosk-portable.zip')
const NODE_DIR = path.dirname(process.execPath)

// 自动读取本机已配置的 gitee 远程地址作为离线包的默认更新源
let giteeUrl = 'https://gitee.com/amast_yuan/forestry-kiosk.git'
try {
  const detected = execFileSync('git', ['remote', 'get-url', 'gitee'], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
  }).trim()
  if (detected) giteeUrl = detected
} catch {
  // fallback to default
}

console.log('============================================================')
console.log('  正在生成【移动硬盘首次线下部署 + Gitee 在线更新完整包】')
console.log('  1. 内置完整绿色 Node.js + npm (runtime\\node\\)，一体机免装 Node')
console.log('  2. 内置干净 .git，默认 origin 直指 Gitee，后续双击即可一键更新')
console.log('  3. 内置已装依赖与已编译页面，首次拷过去 3 秒开屏，且不含 data\\')
console.log('============================================================')
console.log()

console.log(`[1/5] 本机 Node.js 环境: ${process.version} (${process.arch})`)
console.log(`      源目录: ${NODE_DIR}`)
console.log(`      更新源: ${giteeUrl}`)

console.log('\n[2/5] 正在构建最新前端静态页面...')
execSync('npm.cmd --prefix frontend run build', {
  cwd: ROOT_DIR,
  stdio: 'inherit',
})

console.log(`\n[3/5] 正在通过干净本地克隆初始化目标目录: ${OUT_DIR}`)
fs.rmSync(OUT_DIR, { recursive: true, force: true })
if (fs.existsSync(OLD_ZIP)) fs.rmSync(OLD_ZIP, { force: true })
fs.mkdirSync(path.dirname(OUT_DIR), { recursive: true })

// 本地克隆保证工作区 100% 纯净，且包含完整提交历史与干净 .git
execFileSync('git', ['clone', '--branch', 'main', '--single-branch', ROOT_DIR, OUT_DIR], {
  stdio: 'inherit',
})

// 将克隆目录的 origin 设为 Gitee 仓库（无需翻墙即可 git pull）
execFileSync('git', ['remote', 'set-url', 'origin', giteeUrl], { cwd: OUT_DIR })
execFileSync('git', ['config', 'credential.https://gitee.com.provider', 'generic'], {
  cwd: OUT_DIR,
})

console.log('\n[4/5] 正在拷贝绿色版 Node+npm 运行时、前端依赖与编译产物...')
fs.cpSync(NODE_DIR, path.join(OUT_DIR, 'runtime', 'node'), { recursive: true })
fs.cpSync(path.join(ROOT_DIR, 'frontend', 'node_modules'), path.join(OUT_DIR, 'frontend', 'node_modules'), {
  recursive: true,
})
fs.cpSync(path.join(ROOT_DIR, 'frontend', 'dist'), path.join(OUT_DIR, 'frontend', 'dist'), {
  recursive: true,
})

// 确保 bat 脚本全部为 Windows CRLF 换行
for (const file of fs.readdirSync(path.join(OUT_DIR, 'scripts'))) {
  if (file.endsWith('.bat')) {
    const p = path.join(OUT_DIR, 'scripts', file)
    const content = fs.readFileSync(p, 'utf8').replace(/\r?\n/g, '\r\n')
    fs.writeFileSync(p, content, 'utf8')
  }
}

console.log('\n[5/5] 正在生成移动硬盘部署速查说明...')
const guideText = [
  '====================================================================',
  '  城东街道林业站触屏一体机 · 首次移动硬盘部署 + 后续 Gitee 更新指南',
  '====================================================================',
  '',
  '本文件夹已内置：',
  '  - 完整绿色版 Node.js + npm（runtime\\node\\，一体机免安装 Node.js）',
  '  - 已装好的前端依赖与编译产物（首次启动零下载、3 秒开屏）',
  `  - 已关联 Gitee 更新源的 Git 仓库（${giteeUrl}）`,
  '  - 不包含 data\\ 目录，绝不会影响一体机运行期数据',
  '',
  '【一、首次线下部署（只需 3 步）】',
  '1. 把整个文件夹从移动硬盘复制到一体机，例如：C:\\chengdong-forestry-kiosk',
  '2. 进入 scripts\\，长按/右键「register-autostart.bat」→【以管理员身份运行】',
  '   （一次性配好开机自启 + 放行局域网 8780 端口 + 每日 07:30 维护重启）',
  '3. 双击 scripts\\「start-kiosk.bat」→ 3 秒全屏进入可视化大屏！',
  '',
  '【二、后续通过 Gitee 仓库一键更新】',
  '1. 一体机只需装一次 Git for Windows（或把 PortableGit 放进 runtime\\git\\）',
  '2. 以后开发机改完代码推到 Gitee 后，在一体机（或通过向日葵）直接双击：',
  '      scripts\\sync-update.bat',
  '   脚本会自动从 Gitee 拉取更新、利用自带 runtime\\node\\ 构建页面并平滑重启服务，',
  '   同事在后台发布的动态与照片（data\\ 目录）100% 自动保留！',
  '',
  '【三、同事发动态入口】',
  '在大屏左上角圆形「城东街道林业站」徽标连续快速点击 5 下，弹出局域网二维码，',
  '同局域网手机扫码或电脑访问即可发布动态。初始口令：cdly2026（请及时修改）。',
  '',
].join('\r\n')
fs.writeFileSync(
  path.join(OUT_DIR, '双击前必读-部署与更新说明.txt'),
  `\uFEFF${guideText}`,
  'utf8'
)

// 注意：双击前必读 txt 在 .gitignore 里不提交，将其加进本地仓库 exclude 防止干扰 git status
const excludeFile = path.join(OUT_DIR, '.git', 'info', 'exclude')
fs.appendFileSync(excludeFile, '\r\n双击前必读-部署与更新说明.txt\r\n', 'utf8')

const gitStatus = execFileSync('git', ['status', '--short'], {
  cwd: OUT_DIR,
  encoding: 'utf8',
}).trim()

console.log('\n============================================================')
console.log('  打包完成！')
console.log(`  · 请直接将此文件夹拷入移动硬盘：${OUT_DIR}`)
console.log(`  · 离线包内 Git 远程源：${giteeUrl}`)
console.log(`  · 离线包内 Git 工作区状态：${gitStatus ? gitStatus : '完全干净 (clean)，可直接 git pull'}`)
console.log('============================================================')
