import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { DataStore } from './store.mjs'
import { AuthManager } from './auth.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT_DIR = path.resolve(__dirname, '..')
const DATA_DIR = process.env.KIOSK_DATA_DIR || path.join(ROOT_DIR, 'data')
const DIST_DIR = path.join(ROOT_DIR, 'frontend', 'dist')
const PORT = Number(process.env.PORT || 8780)
const HOST = process.env.HOST || '0.0.0.0'

const store = new DataStore(DATA_DIR)
const auth = new AuthManager(DATA_DIR)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

function isVirtualAdapter(name, ip) {
  const lower = String(name || '').toLowerCase()
  if (
    lower.includes('clash') ||
    lower.includes('sing-box') ||
    lower.includes('mihomo') ||
    lower.includes('tun') ||
    lower.includes('tap') ||
    lower.includes('vethernet') ||
    lower.includes('vmware') ||
    lower.includes('virtualbox') ||
    lower.includes('hyper-v') ||
    lower.includes('wsl') ||
    lower.includes('docker') ||
    lower.includes('zerotier') ||
    lower.includes('tailscale')
  ) {
    return true
  }
  // 排除 198.18.0.0/15 (FakeIP/TUN) 与 169.254.0.0/16 (APIPA)
  if (ip.startsWith('198.18.') || ip.startsWith('198.19.') || ip.startsWith('169.254.')) {
    return true
  }
  return false
}

function lanPriority(name, ip) {
  let score = 0
  if (ip.startsWith('192.168.')) score += 30
  else if (ip.startsWith('10.')) score += 20
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) score += 15
  const lower = String(name || '').toLowerCase()
  if (lower.includes('以太网') || lower.includes('ethernet')) score += 12
  if (lower.includes('wlan') || lower.includes('wi-fi') || lower.includes('wifi')) score += 10
  return score
}

function getLanUrls() {
  const ifaces = os.networkInterfaces()
  const urls = []
  for (const name of Object.keys(ifaces)) {
    for (const net of ifaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !isVirtualAdapter(name, net.address)) {
        urls.push({
          interface: name,
          ip: net.address,
          kioskUrl: `http://${net.address}:${PORT}`,
          adminUrl: `http://${net.address}:${PORT}/admin`,
          _score: lanPriority(name, net.address),
        })
      }
    }
  }
  return urls
    .sort((a, b) => b._score - a._score)
    .map(({ _score, ...rest }) => rest)
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function readJsonBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > maxBytes) {
        reject(new Error('请求体过大，请压缩图片后重试'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch {
        reject(new Error('JSON 数据格式错误'))
      }
    })
    req.on('error', reject)
  })
}

function getAuthToken(req) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim()
  }
  return ''
}

function requireAuth(req, res) {
  const token = getAuthToken(req)
  if (!auth.verifyToken(token)) {
    sendJson(res, 401, { ok: false, error: '登录已失效或未授权，请重新输入管理口令' })
    return false
  }
  return true
}

function serveFile(res, filePath, cacheControl = 'public, max-age=3600') {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
    }
    const ext = path.extname(filePath).toLowerCase()
    const contentType = MIME_TYPES[ext] || 'application/octet-stream'
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': cacheControl,
    })
    fs.createReadStream(filePath).pipe(res)
  })
}

function safeJoin(baseDir, requestPath) {
  const decoded = decodeURIComponent(requestPath).replace(/^\/+/, '')
  const resolved = path.resolve(baseDir, decoded)
  if (!resolved.startsWith(path.resolve(baseDir))) {
    return null
  }
  return resolved
}

async function handleApi(req, res, urlObj) {
  const { pathname } = urlObj
  const method = req.method || 'GET'

  try {
    // 公开只读接口（供大屏与后台读取）
    if (method === 'GET' && pathname === '/api/health') {
      const mem = process.memoryUsage()
      return sendJson(res, 200, {
        ok: true,
        status: 'running',
        uptimeSeconds: Math.round(process.uptime()),
        rssMB: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        meta: store.getMeta(),
      })
    }

    if (method === 'GET' && pathname === '/api/meta') {
      return sendJson(res, 200, { ok: true, ...store.getMeta() })
    }

    if (method === 'GET' && pathname === '/api/content') {
      return sendJson(res, 200, { ok: true, data: store.getAll() })
    }

    if (method === 'GET' && pathname === '/api/system-info') {
      const mem = process.memoryUsage()
      return sendJson(res, 200, {
        ok: true,
        port: PORT,
        hostname: os.hostname(),
        lanUrls: getLanUrls(),
        localAdminUrl: `http://127.0.0.1:${PORT}/admin`,
        serverRssMB: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        uptimeSeconds: Math.round(process.uptime()),
        uploads: store.getUploadStats(),
        meta: store.getMeta(),
        isDefaultPassword: auth.isDefaultPassword(),
      })
    }

    // 认证接口
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJsonBody(req)
      const session = auth.login(body.password)
      if (!session) {
        return sendJson(res, 401, { ok: false, error: '管理口令错误，请重新输入' })
      }
      return sendJson(res, 200, { ok: true, ...session })
    }

    if (method === 'GET' && pathname === '/api/auth/check') {
      const valid = auth.verifyToken(getAuthToken(req))
      return sendJson(res, 200, {
        ok: true,
        authenticated: valid,
        isDefaultPassword: auth.isDefaultPassword(),
      })
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      auth.logout(getAuthToken(req))
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'POST' && pathname === '/api/auth/change-password') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      const result = auth.changePassword(body.oldPassword, body.newPassword)
      if (!result.ok) return sendJson(res, 400, result)
      return sendJson(res, 200, { ok: true })
    }

    // ---- 以下接口均需要管理口令认证 ----
    if (method === 'PUT' && pathname === '/api/site') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      const next = store.touchAndSave((d) => {
        d.site = { ...d.site, ...body.site }
        if (Array.isArray(body.heroBanners)) d.heroBanners = body.heroBanners
      })
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'PUT' && pathname === '/api/kpis') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      const next = store.touchAndSave((d) => {
        if (Array.isArray(body.kpis)) d.kpis = body.kpis
        if (body.annualChart) d.annualChart = body.annualChart
      })
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'PUT' && pathname === '/api/updates') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      if (!Array.isArray(body.updates)) {
        return sendJson(res, 400, { ok: false, error: 'updates 必须为数组' })
      }
      const next = store.touchAndSave((d) => {
        d.updates = body.updates
      })
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'PUT' && pathname === '/api/achievements') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      if (!Array.isArray(body.achievements)) {
        return sendJson(res, 400, { ok: false, error: 'achievements 必须为数组' })
      }
      const next = store.touchAndSave((d) => {
        d.achievements = body.achievements
      })
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'PUT' && pathname === '/api/workflows') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req)
      if (!Array.isArray(body.workflows)) {
        return sendJson(res, 400, { ok: false, error: 'workflows 必须为数组' })
      }
      const next = store.touchAndSave((d) => {
        d.workflows = body.workflows
      })
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'POST' && pathname === '/api/upload') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req, 8 * 1024 * 1024)
      const uploaded = store.saveUploadedImage(body.dataUrl, body.filename)
      return sendJson(res, 200, { ok: true, ...uploaded })
    }

    // ---- 预案与制度文档接口 ----
    if (method === 'GET' && pathname.startsWith('/api/documents/')) {
      const docId = decodeURIComponent(pathname.slice('/api/documents/'.length)).split('/')[0]
      const detail = store.getDocumentDetail(docId)
      if (!detail) {
        return sendJson(res, 404, { ok: false, error: '未找到该文件，可能已被删除' })
      }
      return sendJson(res, 200, { ok: true, ...detail })
    }

    if (method === 'POST' && pathname === '/api/documents/upload') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req, 30 * 1024 * 1024)
      const result = store.saveUploadedDocument(body)
      return sendJson(res, 200, { ok: true, ...result })
    }

    if (method === 'POST' && /^\/api\/documents\/[^/]+\/reparse$/.test(pathname)) {
      if (!requireAuth(req, res)) return
      const docId = decodeURIComponent(pathname.split('/')[3])
      const result = store.reparseDocument(docId)
      return sendJson(res, 200, { ok: true, ...result })
    }

    if (method === 'POST' && /^\/api\/documents\/[^/]+\/apply-workflow$/.test(pathname)) {
      if (!requireAuth(req, res)) return
      const docId = decodeURIComponent(pathname.split('/')[3])
      const body = await readJsonBody(req, 2 * 1024 * 1024)
      const result = store.applyRecognizedWorkflow(docId, body.workflow)
      return sendJson(res, 200, { ok: true, ...result })
    }

    if (method === 'DELETE' && /^\/api\/documents\/[^/]+$/.test(pathname)) {
      if (!requireAuth(req, res)) return
      const docId = decodeURIComponent(pathname.split('/')[3])
      const next = store.deleteDocument(docId)
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'GET' && pathname === '/api/backup/export') {
      if (!requireAuth(req, res)) return
      const stamp = new Date().toISOString().slice(0, 10)
      const payload = JSON.stringify(store.getAll(), null, 2)
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="chengdong-forestry-backup-${stamp}.json"`,
      })
      res.end(payload)
      return
    }

    if (method === 'POST' && pathname === '/api/backup/import') {
      if (!requireAuth(req, res)) return
      const body = await readJsonBody(req, 10 * 1024 * 1024)
      const next = store.replaceAll(body.data || body)
      return sendJson(res, 200, { ok: true, data: next })
    }

    if (method === 'POST' && pathname === '/api/backup/reset') {
      if (!requireAuth(req, res)) return
      const next = store.resetToSeed()
      return sendJson(res, 200, { ok: true, data: next })
    }

    return sendJson(res, 404, { ok: false, error: `未知接口: ${pathname}` })
  } catch (err) {
    console.error('[API Error]', pathname, err)
    return sendJson(res, 400, { ok: false, error: err.message || '操作失败' })
  }
}

const server = http.createServer(async (req, res) => {
  // 允许开发阶段跨端口访问
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const urlObj = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
  const { pathname } = urlObj

  if (pathname.startsWith('/api/')) {
    await handleApi(req, res, urlObj)
    return
  }

  // 用户上传的本地图片
  if (pathname.startsWith('/uploads/')) {
    const target = safeJoin(store.uploadsDir, pathname.slice('/uploads/'.length))
    if (!target) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    serveFile(res, target, 'public, max-age=86400')
    return
  }

  // 用户上传的制度与预案原文件（支持 PDF 内嵌直览与 DOCX/TXT 下载）
  if (pathname.startsWith('/documents/')) {
    const rel = pathname.slice('/documents/'.length)
    if (rel.endsWith('.parsed.json')) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    const target = safeJoin(store.documentsDir, rel)
    if (!target) {
      res.writeHead(403)
      res.end('Forbidden')
      return
    }
    serveFile(res, target, 'public, max-age=3600')
    return
  }

  // 托管编译后的前端静态文件
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(
      '<h2>前端尚未构建</h2><p>请在项目根目录执行 <code>npm run build</code> 后刷新页面。</p>'
    )
    return
  }

  const reqFile = pathname === '/' ? '/index.html' : pathname
  const candidate = safeJoin(DIST_DIR, reqFile)
  if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    const isImmutable = pathname.startsWith('/assets/')
    serveFile(
      res,
      candidate,
      isImmutable ? 'public, max-age=31536000, immutable' : 'no-cache'
    )
    return
  }

  // SPA 前端路由回退（支持 /admin 与大屏路径直接刷新）
  serveFile(res, path.join(DIST_DIR, 'index.html'), 'no-cache')
})

server.listen(PORT, HOST, () => {
  console.log('==========================================================')
  console.log(' 城东街道林业站 · 触屏一体机可视化与发布服务已启动')
  console.log('----------------------------------------------------------')
  console.log(` 本机大屏展示地址: http://127.0.0.1:${PORT}`)
  console.log(` 本机内容发布后台: http://127.0.0.1:${PORT}/admin`)
  const lans = getLanUrls()
  if (lans.length > 0) {
    console.log(' 同局域网同事发布地址:')
    for (const item of lans) {
      console.log(`   - [${item.interface}] ${item.adminUrl}`)
    }
  }
  console.log(` 数据存储目录: ${DATA_DIR}`)
  console.log('==========================================================')
})
