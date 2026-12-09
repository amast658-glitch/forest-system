import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createSeedData } from './seed-data.mjs'

const MAX_BACKUPS = 15

export class DataStore {
  constructor(dataDir) {
    this.dataDir = dataDir
    this.contentFile = path.join(dataDir, 'content.json')
    this.uploadsDir = path.join(dataDir, 'uploads')
    this.backupsDir = path.join(dataDir, 'backups')

    fs.mkdirSync(this.dataDir, { recursive: true })
    fs.mkdirSync(this.uploadsDir, { recursive: true })
    fs.mkdirSync(this.backupsDir, { recursive: true })

    this.data = this.loadOrInit()
  }

  loadOrInit() {
    if (fs.existsSync(this.contentFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.contentFile, 'utf8'))
        if (parsed && parsed.site && Array.isArray(parsed.updates)) {
          return parsed
        }
      } catch (err) {
        console.error('[DataStore] 读取 content.json 失败，尝试恢复默认种子:', err.message)
      }
    }

    const seed = createSeedData()
    this.writeAtomic(seed, false)
    return seed
  }

  writeAtomic(nextData, createBackup = true) {
    if (createBackup && fs.existsSync(this.contentFile)) {
      try {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-')
        const backupPath = path.join(this.backupsDir, `content-${stamp}.json`)
        fs.copyFileSync(this.contentFile, backupPath)
        this.pruneBackups()
      } catch (err) {
        console.warn('[DataStore] 自动备份失败:', err.message)
      }
    }

    const tmpFile = `${this.contentFile}.tmp`
    fs.writeFileSync(tmpFile, JSON.stringify(nextData, null, 2), 'utf8')
    fs.renameSync(tmpFile, this.contentFile)
    this.data = nextData
  }

  pruneBackups() {
    const files = fs
      .readdirSync(this.backupsDir)
      .filter((name) => name.startsWith('content-') && name.endsWith('.json'))
      .sort()
    if (files.length > MAX_BACKUPS) {
      for (const oldFile of files.slice(0, files.length - MAX_BACKUPS)) {
        try {
          fs.unlinkSync(path.join(this.backupsDir, oldFile))
        } catch {
          // ignore
        }
      }
    }
  }

  getAll() {
    return this.data
  }

  getMeta() {
    return {
      version: this.data.version || 1,
      updatedAt: this.data.updatedAt,
    }
  }

  touchAndSave(mutator) {
    const cloned = structuredClone(this.data)
    mutator(cloned)
    cloned.version = (cloned.version || 1) + 1
    cloned.updatedAt = new Date().toISOString()
    this.writeAtomic(cloned, true)
    return cloned
  }

  replaceAll(incoming) {
    if (!incoming || typeof incoming !== 'object' || !incoming.site || !Array.isArray(incoming.updates)) {
      throw new Error('导入的数据格式不正确，缺少必要字段（site / updates）')
    }
    const next = {
      ...createSeedData(),
      ...incoming,
      version: (this.data.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    }
    this.writeAtomic(next, true)
    return next
  }

  resetToSeed() {
    const seed = createSeedData()
    seed.version = (this.data.version || 1) + 1
    seed.updatedAt = new Date().toISOString()
    this.writeAtomic(seed, true)
    return seed
  }

  saveUploadedImage(dataUrl, originalName = 'image') {
    const match = /^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl || '')
    if (!match) {
      throw new Error('仅支持上传 WebP / JPG / PNG 格式的图片')
    }
    const mime = match[1].toLowerCase()
    const ext = mime.includes('webp') ? 'webp' : mime.includes('png') ? 'png' : 'jpg'
    const buf = Buffer.from(match[2], 'base64')
    if (buf.length === 0) {
      throw new Error('图片内容为空')
    }
    if (buf.length > 5 * 1024 * 1024) {
      throw new Error('单张压缩后图片不能超过 5MB')
    }

    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const randomId = crypto.randomBytes(4).toString('hex')
    const safePrefix = String(originalName || 'img')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 16) || 'img'
    const filename = `${dateTag}-${safePrefix}-${randomId}.${ext}`
    const targetPath = path.join(this.uploadsDir, filename)
    fs.writeFileSync(targetPath, buf)

    return {
      url: `/uploads/${filename}`,
      filename,
      sizeBytes: buf.length,
    }
  }

  getUploadStats() {
    try {
      const files = fs.readdirSync(this.uploadsDir)
      let totalBytes = 0
      for (const f of files) {
        const stat = fs.statSync(path.join(this.uploadsDir, f))
        if (stat.isFile()) totalBytes += stat.size
      }
      return { count: files.length, totalBytes }
    } catch {
      return { count: 0, totalBytes: 0 }
    }
  }
}
