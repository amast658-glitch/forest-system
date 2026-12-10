import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createSeedData, createSeedFirePlanText } from './seed-data.mjs'
import {
  analyzeDocumentForWorkflows,
  parseDocxBuffer,
  parsePlainTextToParagraphs,
  parseTextBuffer,
} from './doc-parser.mjs'

const MAX_BACKUPS = 15

export class DataStore {
  constructor(dataDir) {
    this.dataDir = dataDir
    this.contentFile = path.join(dataDir, 'content.json')
    this.uploadsDir = path.join(dataDir, 'uploads')
    this.documentsDir = path.join(dataDir, 'documents')
    this.backupsDir = path.join(dataDir, 'backups')

    fs.mkdirSync(this.dataDir, { recursive: true })
    fs.mkdirSync(this.uploadsDir, { recursive: true })
    fs.mkdirSync(this.documentsDir, { recursive: true })
    fs.mkdirSync(this.backupsDir, { recursive: true })

    this.data = this.loadOrInit()
    this.ensureSeedDocument()
  }

  loadOrInit() {
    if (fs.existsSync(this.contentFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.contentFile, 'utf8'))
        if (parsed && parsed.site && Array.isArray(parsed.updates)) {
          // 兼容旧版本 content.json，自动补齐 documents 字段
          if (!Array.isArray(parsed.documents)) {
            parsed.documents = []
            this.writeAtomic(parsed, false)
          }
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

  /**
   * 首次运行或升级到 v1.1.0 时，写入一份示例《森林防火应急预案》示范文件供开箱体验
   */
  ensureSeedDocument() {
    const demoId = 'doc-fire-plan-demo'
    const storedName = 'seed-forest-fire-plan-demo.txt'
    const rawFilePath = path.join(this.documentsDir, storedName)
    const parsedFilePath = path.join(this.documentsDir, `${demoId}.parsed.json`)

    const hasDemoMeta = Array.isArray(this.data.documents)
      && this.data.documents.some((d) => d.id === demoId)

    // 如果已经存在用户自己的文档（非空且无 demo），尊重用户删除 demo 的决定
    if (Array.isArray(this.data.documents) && this.data.documents.length > 0 && !hasDemoMeta) {
      return
    }

    if (hasDemoMeta && fs.existsSync(rawFilePath) && fs.existsSync(parsedFilePath)) {
      return
    }

    try {
      const sampleText = createSeedFirePlanText()
      const buf = Buffer.from(`\uFEFF${sampleText}`, 'utf8')
      fs.writeFileSync(rawFilePath, buf)

      const { paragraphs, plainText } = parseTextBuffer(buf)
      const analysis = analyzeDocumentForWorkflows({
        title: '城东街道森林防火应急预案（示例示范文本）',
        paragraphs,
        plainText,
      })

      fs.writeFileSync(
        parsedFilePath,
        JSON.stringify({ id: demoId, paragraphs, updatedAt: new Date().toISOString() }, null, 2),
        'utf8'
      )

      const docMeta = {
        id: demoId,
        title: '城东街道森林防火应急预案（示例示范文本）',
        fileName: '城东街道森林防火应急预案（示例示范文本）.txt',
        storedName,
        fileType: 'txt',
        mimeType: 'text/plain; charset=utf-8',
        category: analysis.inferredCategory,
        department: analysis.inferredDepartment,
        sizeBytes: buf.length,
        fileUrl: `/documents/${storedName}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
        paragraphCount: paragraphs.length,
        outline: analysis.outline,
        recognizedWorkflow: analysis.recognizedWorkflow,
        recognizedCount: analysis.recognizedCount,
        linkedWorkflowId: 'wf-fire-emergency',
        isDemo: true,
      }

      if (!hasDemoMeta) {
        const cloned = structuredClone(this.data)
        cloned.documents = [docMeta]
        const fireWf = cloned.workflows?.find((w) => w.id === 'wf-fire-emergency')
        if (fireWf && !fireWf.sourceDocumentId) {
          fireWf.sourceDocumentId = demoId
          fireWf.sourceDocumentTitle = docMeta.title
          if (fireWf.badge === '占位模板 · 待完善') {
            fireWf.badge = '已关联预案示范'
          }
        }
        this.writeAtomic(cloned, false)
      }
    } catch (err) {
      console.warn('[DataStore] 初始化示例预案文件失败:', err.message)
    }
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
      documents: Array.isArray(incoming.documents) ? incoming.documents : [],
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
    this.ensureSeedDocument()
    return this.data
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
    const safePrefix =
      String(originalName || 'img')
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

  /**
   * 上传制度/预案文档（.docx / .pdf / .txt / .md），解析正文并智能识别相关工作流程
   */
  saveUploadedDocument({ filename, title, category, department, base64Data, extractedText }) {
    const rawName = String(filename || '').trim()
    const extMatch = /\.(docx|pdf|txt|md)$/i.exec(rawName)
    if (!extMatch) {
      throw new Error('当前支持上传 Word (.docx)、PDF (.pdf)、文本 (.txt / .md) 文件；若是旧版 .doc 请先在 WPS/Word 中另存为 .docx')
    }
    const fileType = extMatch[1].toLowerCase()

    const cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '')
    const buf = Buffer.from(cleanBase64, 'base64')
    if (buf.length === 0) {
      throw new Error('上传的文件内容为空')
    }
    if (buf.length > 20 * 1024 * 1024) {
      throw new Error('单个文件大小不能超过 20MB')
    }

    const docId = `doc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`
    const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, '')
    const storedName = `${dateTag}-${docId}.${fileType}`
    const rawTarget = path.join(this.documentsDir, storedName)
    fs.writeFileSync(rawTarget, buf)

    let parsedResult = { paragraphs: [], plainText: '' }
    try {
      if (fileType === 'docx') {
        parsedResult = parseDocxBuffer(buf)
      } else if (fileType === 'txt' || fileType === 'md') {
        parsedResult = parseTextBuffer(buf)
      } else if (fileType === 'pdf') {
        parsedResult = parsePlainTextToParagraphs(extractedText || '')
      }
    } catch (err) {
      // 解析失败时删除已落盘文件并提示原因
      try {
        fs.unlinkSync(rawTarget)
      } catch {
        // ignore
      }
      throw err
    }

    const displayTitle =
      String(title || '').trim() || rawName.replace(/\.(docx|pdf|txt|md)$/i, '').trim()

    const analysis = analyzeDocumentForWorkflows({
      title: displayTitle,
      paragraphs: parsedResult.paragraphs,
      plainText: parsedResult.plainText,
    })

    const parsedFilePath = path.join(this.documentsDir, `${docId}.parsed.json`)
    fs.writeFileSync(
      parsedFilePath,
      JSON.stringify(
        {
          id: docId,
          paragraphs: parsedResult.paragraphs,
          updatedAt: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf8'
    )

    const mimeMap = {
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      pdf: 'application/pdf',
      txt: 'text/plain; charset=utf-8',
      md: 'text/markdown; charset=utf-8',
    }

    const docMeta = {
      id: docId,
      title: displayTitle,
      fileName: rawName,
      storedName,
      fileType,
      mimeType: mimeMap[fileType],
      category: String(category || '').trim() || analysis.inferredCategory,
      department: String(department || '').trim() || analysis.inferredDepartment,
      sizeBytes: buf.length,
      fileUrl: `/documents/${storedName}`,
      uploadedAt: new Date().toISOString().slice(0, 10),
      paragraphCount: parsedResult.paragraphs.length,
      outline: analysis.outline,
      recognizedWorkflow: {
        ...analysis.recognizedWorkflow,
        department: String(department || '').trim() || analysis.inferredDepartment,
      },
      recognizedCount: analysis.recognizedCount,
      linkedWorkflowId: '',
      isDemo: false,
    }

    const nextData = this.touchAndSave((d) => {
      if (!Array.isArray(d.documents)) d.documents = []
      d.documents.unshift(docMeta)
    })

    return {
      document: docMeta,
      paragraphs: parsedResult.paragraphs,
      data: nextData,
    }
  }

  getDocumentDetail(docId) {
    const doc = (this.data.documents || []).find((d) => d.id === docId)
    if (!doc) return null

    const parsedFilePath = path.join(this.documentsDir, `${docId}.parsed.json`)
    let paragraphs = []
    if (fs.existsSync(parsedFilePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(parsedFilePath, 'utf8'))
        if (Array.isArray(raw.paragraphs)) paragraphs = raw.paragraphs
      } catch {
        paragraphs = []
      }
    }
    return { document: doc, paragraphs }
  }

  reparseDocument(docId) {
    const detail = this.getDocumentDetail(docId)
    if (!detail) throw new Error('未找到对应的文档记录')

    const { document: doc } = detail
    const rawPath = path.join(this.documentsDir, doc.storedName)
    let paragraphs = detail.paragraphs
    let plainText = paragraphs.map((p) => p.text).join('\n')

    if (fs.existsSync(rawPath) && (doc.fileType === 'docx' || doc.fileType === 'txt' || doc.fileType === 'md')) {
      const buf = fs.readFileSync(rawPath)
      const parsed = doc.fileType === 'docx' ? parseDocxBuffer(buf) : parseTextBuffer(buf)
      paragraphs = parsed.paragraphs
      plainText = parsed.plainText
      fs.writeFileSync(
        path.join(this.documentsDir, `${docId}.parsed.json`),
        JSON.stringify({ id: docId, paragraphs, updatedAt: new Date().toISOString() }, null, 2),
        'utf8'
      )
    }

    const analysis = analyzeDocumentForWorkflows({
      title: doc.title,
      paragraphs,
      plainText,
    })

    const nextData = this.touchAndSave((d) => {
      const target = (d.documents || []).find((x) => x.id === docId)
      if (!target) return
      target.paragraphCount = paragraphs.length
      target.outline = analysis.outline
      target.recognizedWorkflow = {
        ...analysis.recognizedWorkflow,
        department: target.department || analysis.inferredDepartment,
      }
      target.recognizedCount = analysis.recognizedCount
    })

    const updatedDoc = nextData.documents.find((x) => x.id === docId)
    return { document: updatedDoc, paragraphs, data: nextData }
  }

  /**
   * 将从文件识别出的工作流程一键同步发布到「林业工作流程」并双向关联原文件
   */
  applyRecognizedWorkflow(docId, customWorkflow) {
    const doc = (this.data.documents || []).find((d) => d.id === docId)
    if (!doc) throw new Error('未找到该文件，无法生成流程')

    const sourceWf = customWorkflow || doc.recognizedWorkflow
    if (!sourceWf || !sourceWf.title) {
      throw new Error('识别的流程数据不完整')
    }

    let createdOrUpdatedId = ''
    const nextData = this.touchAndSave((d) => {
      if (!Array.isArray(d.workflows)) d.workflows = []
      const targetDoc = (d.documents || []).find((x) => x.id === docId)
      const existingIdx = targetDoc?.linkedWorkflowId
        ? d.workflows.findIndex((w) => w.id === targetDoc.linkedWorkflowId)
        : -1

      const workflowRecord = {
        id: existingIdx >= 0 ? d.workflows[existingIdx].id : `wf-doc-${Date.now()}`,
        title: String(sourceWf.title).trim(),
        shortTitle: String(sourceWf.shortTitle || sourceWf.title).trim().slice(0, 10),
        mode: sourceWf.mode === 'periodic' ? 'periodic' : 'steps',
        badge: String(sourceWf.badge || '文件智能识别').trim(),
        icon: sourceWf.icon || 'file-check',
        summary: String(sourceWf.summary || '').trim(),
        department: String(sourceWf.department || doc.department || '城东街道林业站').trim(),
        note:
          String(sourceWf.note || '').trim() ||
          `本流程关联原文件《${doc.title}》，点击上方「打开关联原文件」可随时阅览完整条款。`,
        tiers: Array.isArray(sourceWf.tiers) ? sourceWf.tiers : [],
        steps: Array.isArray(sourceWf.steps) ? sourceWf.steps : [],
        sourceDocumentId: doc.id,
        sourceDocumentTitle: doc.title,
      }

      if (existingIdx >= 0) {
        d.workflows[existingIdx] = workflowRecord
      } else {
        d.workflows.push(workflowRecord)
      }

      createdOrUpdatedId = workflowRecord.id
      if (targetDoc) {
        targetDoc.linkedWorkflowId = workflowRecord.id
        targetDoc.recognizedWorkflow = {
          title: workflowRecord.title,
          shortTitle: workflowRecord.shortTitle,
          mode: workflowRecord.mode,
          badge: workflowRecord.badge,
          icon: workflowRecord.icon,
          summary: workflowRecord.summary,
          department: workflowRecord.department,
          note: workflowRecord.note,
          tiers: workflowRecord.tiers,
          steps: workflowRecord.steps,
        }
        targetDoc.recognizedCount =
          workflowRecord.mode === 'periodic'
            ? workflowRecord.tiers.length
            : workflowRecord.steps.length
      }
    })

    return { workflowId: createdOrUpdatedId, data: nextData }
  }

  deleteDocument(docId) {
    const doc = (this.data.documents || []).find((d) => d.id === docId)
    if (!doc) throw new Error('未找到要删除的文件')

    // 清理原文件与解析缓存
    for (const p of [
      path.join(this.documentsDir, doc.storedName),
      path.join(this.documentsDir, `${docId}.parsed.json`),
    ]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p)
      } catch {
        // ignore
      }
    }

    return this.touchAndSave((d) => {
      d.documents = (d.documents || []).filter((x) => x.id !== docId)
      for (const wf of d.workflows || []) {
        if (wf.sourceDocumentId === docId) {
          delete wf.sourceDocumentId
          delete wf.sourceDocumentTitle
        }
      }
    })
  }

  getUploadStats() {
    let count = 0
    let totalBytes = 0
    for (const dir of [this.uploadsDir, this.documentsDir]) {
      try {
        const files = fs.readdirSync(dir)
        for (const f of files) {
          if (f.endsWith('.parsed.json')) continue
          const stat = fs.statSync(path.join(dir, f))
          if (stat.isFile()) {
            count++
            totalBytes += stat.size
          }
        }
      } catch {
        // ignore
      }
    }
    return { count, totalBytes }
  }
}
