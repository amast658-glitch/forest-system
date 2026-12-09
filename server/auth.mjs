import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const DEFAULT_PASSWORD = process.env.ADMIN_DEFAULT_PASSWORD || 'cdly2026'
const SESSION_TTL_MS = 12 * 60 * 60 * 1000 // 12 小时有效期

export class AuthManager {
  constructor(dataDir) {
    this.authFile = path.join(dataDir, 'auth.json')
    this.sessions = new Map()
    this.config = this.loadOrInit()
  }

  hashPassword(password, salt) {
    return crypto.scryptSync(String(password), salt, 64).toString('hex')
  }

  loadOrInit() {
    if (fs.existsSync(this.authFile)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.authFile, 'utf8'))
        if (raw && raw.salt && raw.hash) {
          return raw
        }
      } catch {
        // fallback to re-init
      }
    }

    const salt = crypto.randomBytes(16).toString('hex')
    const config = {
      salt,
      hash: this.hashPassword(DEFAULT_PASSWORD, salt),
      isDefaultPassword: true,
      updatedAt: new Date().toISOString(),
    }
    this.saveConfig(config)
    return config
  }

  saveConfig(config) {
    const tmp = `${this.authFile}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8')
    fs.renameSync(tmp, this.authFile)
    this.config = config
  }

  verifyPassword(password) {
    if (!password || typeof password !== 'string') return false
    const derived = this.hashPassword(password, this.config.salt)
    const a = Buffer.from(derived, 'hex')
    const b = Buffer.from(this.config.hash, 'hex')
    if (a.length !== b.length) return false
    return crypto.timingSafeEqual(a, b)
  }

  login(password) {
    if (!this.verifyPassword(password)) return null
    this.pruneExpiredSessions()
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = Date.now() + SESSION_TTL_MS
    this.sessions.set(token, { expiresAt })
    return {
      token,
      expiresAt,
      isDefaultPassword: Boolean(this.config.isDefaultPassword),
    }
  }

  verifyToken(token) {
    if (!token) return false
    const session = this.sessions.get(token)
    if (!session) return false
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token)
      return false
    }
    // 滑动续期
    session.expiresAt = Date.now() + SESSION_TTL_MS
    return true
  }

  logout(token) {
    if (token) this.sessions.delete(token)
  }

  changePassword(oldPassword, newPassword) {
    if (!this.verifyPassword(oldPassword)) {
      return { ok: false, error: '当前管理口令不正确' }
    }
    if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      return { ok: false, error: '新口令长度至少需要 6 位' }
    }
    const salt = crypto.randomBytes(16).toString('hex')
    this.saveConfig({
      salt,
      hash: this.hashPassword(newPassword.trim(), salt),
      isDefaultPassword: false,
      updatedAt: new Date().toISOString(),
    })
    return { ok: true }
  }

  isDefaultPassword() {
    return Boolean(this.config.isDefaultPassword)
  }

  pruneExpiredSessions() {
    const now = Date.now()
    for (const [token, session] of this.sessions.entries()) {
      if (now > session.expiresAt) this.sessions.delete(token)
    }
  }
}
