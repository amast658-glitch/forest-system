import zlib from 'node:zlib'

/**
 * 城东街道林业站 · 零依赖文档解析与林业工作流程智能识别引擎
 * --------------------------------------------------------------
 * 1. 纯 Node.js 内置模块解析 .docx (ZIP + word/document.xml) 与 .txt/.md (UTF-8 / GB18030)
 * 2. 兼容前端 pdfjs-dist 离线提取的 PDF 正文文本
 * 3. 针对中文政务公文 / 林业预案（如《森林防火应急预案》《林长巡林制度》）智能识别：
 *    - 周期分级制度（periodic）：村级/乡级/市级 + 每月/每季度/每半年/每年
 *    - 阶梯步骤流程（steps）：一二三四 / 第一步 / 1.2.3. / 预警-报告-响应-处置-归档
 */

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
}

/**
 * 零依赖读取 ZIP 归档中指定路径条目（支持 Store=0 与 Deflate=8）
 */
function extractZipEntry(buffer, targetName) {
  const normalizedTarget = targetName.replace(/\\/g, '/')

  // 定位 End of Central Directory (EOCD: 0x06054b50)
  const minPos = Math.max(0, buffer.length - 65557)
  let eocdOffset = -1
  for (let i = buffer.length - 22; i >= minPos; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset < 0) {
    throw new Error('文件不是有效的 .docx (ZIP) 压缩包，请确认未损坏或并非旧版 .doc 格式')
  }

  const cdEntries = buffer.readUInt16LE(eocdOffset + 10)
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16)

  let offset = cdOffset
  for (let idx = 0; idx < cdEntries; idx++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) break
    const method = buffer.readUInt16LE(offset + 10)
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const nameLen = buffer.readUInt16LE(offset + 28)
    const extraLen = buffer.readUInt16LE(offset + 30)
    const commentLen = buffer.readUInt16LE(offset + 32)
    const localHeaderOffset = buffer.readUInt32LE(offset + 42)
    const name = buffer.subarray(offset + 46, offset + 46 + nameLen).toString('utf8')
    offset += 46 + nameLen + extraLen + commentLen

    if (name === normalizedTarget) {
      if (localHeaderOffset + 30 > buffer.length || buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
        throw new Error('DOCX 内部文件头校验失败')
      }
      const lNameLen = buffer.readUInt16LE(localHeaderOffset + 26)
      const lExtraLen = buffer.readUInt16LE(localHeaderOffset + 28)
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen
      const compressed = buffer.subarray(dataStart, dataStart + compressedSize)

      if (method === 0) return compressed
      if (method === 8) return zlib.inflateRawSync(compressed)
      throw new Error(`暂不支持的 ZIP 压缩方式 (${method})`)
    }
  }
  return null
}

/**
 * 解析 .docx -> 结构化段落列表 + 纯文本
 */
export function parseDocxBuffer(buffer) {
  const xmlBuf = extractZipEntry(buffer, 'word/document.xml')
  if (!xmlBuf) {
    throw new Error('未能从 .docx 中读取 word/document.xml 正文内容')
  }
  const xml = xmlBuf.toString('utf8')
  const paragraphs = []

  // 按 <w:p ...>...</w:p> 顺序提取段落与表格单元格文本
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g
  let match
  while ((match = pRegex.exec(xml)) !== null) {
    const inner = match[1]
    const styleMatch = /<w:pStyle\b[^>]*w:val="([^"]+)"/i.exec(inner)
    const styleVal = styleMatch ? styleMatch[1] : ''
    const hasBold = /<w:b(?:\s|\/|>)/.test(inner) && !/<w:b\b[^>]*w:val="0"/.test(inner)

    // 收集所有 <w:t> 节点，兼容换行 <w:br/> 和制表符 <w:tab/>
    const tokens = []
    const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g
    let tMatch
    while ((tMatch = tRegex.exec(inner)) !== null) {
      if (tMatch[0].startsWith('<w:tab')) tokens.push(' ')
      else if (tMatch[0].startsWith('<w:br')) tokens.push('\n')
      else tokens.push(decodeXmlEntities(tMatch[1]))
    }

    const rawText = tokens.join('').replace(/\r/g, '').trim()
    if (!rawText) continue

    for (const line of rawText.split('\n').map((l) => l.trim()).filter(Boolean)) {
      const headingLevel = detectHeadingLevel(line, styleVal, hasBold)
      paragraphs.push({
        index: paragraphs.length,
        text: line,
        headingLevel,
      })
    }
  }

  return {
    paragraphs,
    plainText: paragraphs.map((p) => p.text).join('\n'),
  }
}

/**
 * 解析纯文本 / Markdown，自动兼容 UTF-8 与 GB18030 (GBK)
 */
export function parseTextBuffer(buffer) {
  let text = ''
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    try {
      text = new TextDecoder('gb18030').decode(buffer)
    } catch {
      text = buffer.toString('utf8')
    }
  }
  text = text.replace(/^\uFEFF/, '')
  return parsePlainTextToParagraphs(text)
}

export function parsePlainTextToParagraphs(rawText) {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  const paragraphs = lines.map((line, idx) => {
    const mdMatch = /^(#{1,3})\s+(.+)$/.exec(line)
    if (mdMatch) {
      return {
        index: idx,
        text: mdMatch[2].trim(),
        headingLevel: mdMatch[1].length,
      }
    }
    return {
      index: idx,
      text: line,
      headingLevel: detectHeadingLevel(line, '', false),
    }
  })

  return {
    paragraphs,
    plainText: paragraphs.map((p) => p.text).join('\n'),
  }
}

function detectHeadingLevel(line, styleVal = '', hasBold = false) {
  if (/heading\s*1|^1$|标题\s*1/i.test(styleVal)) return 1
  if (/heading\s*2|^2$|标题\s*2/i.test(styleVal)) return 2
  if (/heading\s*3|^3$|标题\s*3/i.test(styleVal)) return 3

  if (line.length <= 42) {
    if (/^第[一二三四五六七八九十百\d]+[章节部分]\s*/.test(line)) return 1
    if (/^[一二三四五六七八九十]+[、.．]\s*/.test(line)) return 1
    if (/^[（(][一二三四五六七八九十\d]+[)）]\s*/.test(line)) return 2
    if (/^第[一二三四五六七八九十\d]+[步条阶段]\s*/.test(line)) return 2
    if (/^\d{1,2}[.、．]\s*[^\d]/.test(line) && !/[。；]$/.test(line)) return 2
    if (/^(?:STEP|步骤)\s*\d+/i.test(line)) return 2
    if (hasBold && line.length <= 28 && !/[，。；：！？]$/.test(line)) return 2
  }
  return 0
}

function cleanHeadingPrefix(text) {
  return String(text || '')
    .replace(/^第[一二三四五六七八九十百\d]+[章节部分步条阶段][：:、.\s]*/, '')
    .replace(/^[一二三四五六七八九十]+[、.．\s]+/, '')
    .replace(/^[（(][一二三四五六七八九十\d]+[)）][：:、.\s]*/, '')
    .replace(/^\d{1,2}[.、．)\）\s]+/, '')
    .replace(/^(?:STEP|步骤)\s*\d+[：:、.\s]*/i, '')
    .trim()
}

function extractClause(text, keywords, fallback = '') {
  const sentences = String(text || '')
    .split(/[。；;\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
  for (const s of sentences) {
    if (keywords.some((kw) => s.includes(kw))) {
      return s.length > 68 ? `${s.slice(0, 68)}…` : s
    }
  }
  return fallback
}

function extractResponsible(text, defaultDept) {
  const roles = [
    '街道森防办',
    '森林防灭火指挥部',
    '应急指挥部',
    '街道林长办',
    '林长办',
    '城东街道林业站',
    '林业站',
    '村级林长',
    '乡级林长',
    '市级林长',
    '专职护林员',
    '护林员',
    '村级扑火队',
    '应急救援队',
    '专业扑火队',
    '街道值班室',
    '属地村社',
    '各村社',
    '申请人',
  ]
  const found = []
  for (const role of roles) {
    if (text.includes(role) && !found.some((existing) => existing.includes(role))) {
      found.push(role)
      if (found.length >= 3) break
    }
  }
  return found.length > 0 ? found.join(' / ') : defaultDept
}

function inferCategoryAndIcon(title, fullText) {
  const sample = `${title} ${fullText.slice(0, 600)}`
  if (/防火|火情|火险|扑火|灭火|用火|火灾/.test(sample)) {
    return { category: '森林防火', department: '林业站 / 街道森防办', icon: 'flame' }
  }
  if (/林长|巡林|巡护|台账/.test(sample)) {
    return { category: '林长制', department: '城东街道林长办', icon: 'calendar-check' }
  }
  if (/采伐|林权|占用|征用|许可|审批/.test(sample)) {
    return { category: '林政办证', department: '城东街道林业站窗口', icon: 'file-check' }
  }
  if (/病虫害|松材线虫|有害生物|除治|防治/.test(sample)) {
    return { category: '有害生物防治', department: '林业站生态管护组', icon: 'bug' }
  }
  if (/造林|绿化|古树|抚育|生态修复/.test(sample)) {
    return { category: '造林绿化', department: '城东街道林业站', icon: 'layers' }
  }
  return { category: '林业综合制度', department: '城东街道林业站', icon: 'file-check' }
}

/**
 * 识别周期分级制度（如：村级每月、乡级每季、市级每半年）
 */
function tryRecognizePeriodicTiers(paragraphs, fullText, defaultDept) {
  const freqDefs = [
    { regex: /每个?月|按月|月度/, frequency: '每个月', accent: 'forest' },
    { regex: /每个?季度|按季度?|季度/, frequency: '每个季度', accent: 'emerald' },
    { regex: /每半年|半年度?/, frequency: '每半年', accent: 'pine' },
    { regex: /每年|年度/, frequency: '每年', accent: 'pine' },
  ]
  const levelDefs = [
    { regex: /村级林长|村级|村社|护林员/, level: '村级林长' },
    { regex: /乡级林长|乡级|街道级|镇级/, level: '乡级林长' },
    { regex: /市级林长|市级|区级|县级/, level: '市级林长' },
  ]

  // 检查是否包含多周期关键词
  const matchedFreqs = freqDefs.filter((f) => f.regex.test(fullText))
  if (matchedFreqs.length < 2) return null

  const sentences = paragraphs.flatMap((p) =>
    p.text
      .split(/[。；]/)
      .map((s) => ({ text: s.trim(), sourceIndex: p.index }))
      .filter((s) => s.text.length >= 6)
  )

  const tiers = []
  const usedKey = new Set()

  for (const fDef of freqDefs) {
    const matchedSentences = sentences.filter((s) => fDef.regex.test(s.text))
    if (matchedSentences.length === 0) continue

    const combined = matchedSentences.map((s) => s.text).join('；')
    const matchedLevel = levelDefs.find((l) => l.regex.test(combined))
    const levelName = matchedLevel ? matchedLevel.level : `${fDef.frequency}履职主体`
    const key = `${fDef.frequency}-${levelName}`
    if (usedKey.has(key)) continue
    usedKey.add(key)

    const actions = matchedSentences.slice(0, 3).map((s) => s.text)
    const archiveRequirement =
      extractClause(combined, ['归档', '台账', '记录', '立卷', '留存', '报送'], '') ||
      `按${fDef.frequency}规范整理相关工作记录并及时归档备查。`

    tiers.push({
      id: `tier-auto-${tiers.length + 1}`,
      frequency: fDef.frequency,
      level: levelName,
      accent: fDef.accent,
      lead: `${fDef.frequency}开展${levelName}相关工作与台账落实`,
      actions,
      archiveRequirement,
      responsible: extractResponsible(combined, defaultDept),
      sourceParagraphIndex: matchedSentences[0].sourceIndex,
    })
  }

  return tiers.length >= 2 ? tiers : null
}

/**
 * 识别阶梯步骤工作流程（如《森林防火应急预案》中的预警/报告/响应/扑救/善后）
 */
function recognizeStepWorkflow(paragraphs, defaultDept) {
  const workflowSignals = [
    '流程',
    '程序',
    '步骤',
    '应急响应',
    '应急处置',
    '处置流程',
    '先期处置',
    '火情报告',
    '预警',
    '报告',
    '核实',
    '扑救',
    '疏散',
    '撤离',
    '善后',
    '看守',
    '清理',
    '申请',
    '受理',
    '踏查',
    '审核',
    '审批',
    '公示',
    '验收',
    '监测',
    '除治',
    '巡林',
    '巡查',
    '归档',
    '台账',
    '报送',
    '启动',
    '响应',
  ]

  // 1. 按大标题/小标题将文档切分成章节块
  const sections = []
  let current = null
  for (const p of paragraphs) {
    if (p.headingLevel === 1 || p.headingLevel === 2) {
      if (current) sections.push(current)
      current = {
        heading: p.text,
        cleanHeading: cleanHeadingPrefix(p.text),
        level: p.headingLevel,
        sourceParagraphIndex: p.index,
        bodyParagraphs: [],
      }
    } else if (current) {
      current.bodyParagraphs.push(p)
    }
  }
  if (current) sections.push(current)

  // 2. 尝试定位“核心流程/应急处置”父章节下的子步骤（例如：第四章 应急处置流程 -> (一)...(二)...(三)...(四)...）
  let candidateBlocks = []

  const parentFlowSections = sections.filter(
    (s) =>
      s.level === 1 &&
      /(流程|处置|响应|程序|步骤|办理|预警与报告|扑救|运行机制|工作步骤)/.test(s.heading)
  )

  if (parentFlowSections.length > 0) {
    const collected = []
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i]
      if (parentFlowSections.includes(sec)) {
        // 收集紧跟在该一级流程标题后的二级子节
        let subCount = 0
        for (let j = i + 1; j < sections.length && sections[j].level > 1; j++) {
          collected.push(sections[j])
          subCount++
        }
        // 如果该一级标题下没有二级标题，但正文有多条编号段落，也把该节自身或内部条目拆出来
        if (subCount === 0 && sec.bodyParagraphs.length > 0) {
          collected.push(sec)
        }
      }
    }
    if (collected.length >= 2) {
      candidateBlocks = collected
    }
  }

  // 3. 若未命中单独父章节，则筛选所有包含流程动作信号的小节（排除纯“总则/附则/编者按”）
  if (candidateBlocks.length < 2) {
    const scored = sections
      .filter((s) => !/^(总则|编制目的|编制依据|适用范围|附则|附件|说明)$/.test(s.cleanHeading))
      .map((s) => {
        const full = `${s.heading} ${s.bodyParagraphs.map((b) => b.text).join(' ')}`
        let score = 0
        for (const kw of workflowSignals) {
          if (full.includes(kw)) score += s.heading.includes(kw) ? 3 : 1
        }
        return { sec: s, score }
      })
      .filter((item) => item.score > 0)

    // 优先使用带动作信号的二级步骤，否则使用一级章节
    const level2 = scored.filter((x) => x.sec.level === 2)
    if (level2.length >= 2) {
      candidateBlocks = level2.map((x) => x.sec)
    } else if (scored.length >= 2) {
      candidateBlocks = scored.map((x) => x.sec)
    }
  }

  // 4. 若整篇文档是扁平编号行（如 1. ... 2. ... 3. ... 没有多级正文），直接从带编号段落抽取
  if (candidateBlocks.length < 2) {
    const numbered = paragraphs.filter((p) =>
      /^(?:第[一二三四五六七八九十\d]+[步条]|[一二三四五六七八九十]+[、.．]|[（(][一二三四五六七八九十\d]+[)）]|\d{1,2}[.、．])/.test(
        p.text
      )
    )
    if (numbered.length >= 2) {
      candidateBlocks = numbered.slice(0, 8).map((p) => {
        const split = /^([^：:。]{2,24})[：:](.+)$/.exec(cleanHeadingPrefix(p.text))
        return {
          heading: p.text,
          cleanHeading: split ? split[1].trim() : cleanHeadingPrefix(p.text).slice(0, 22),
          level: 2,
          sourceParagraphIndex: p.index,
          bodyParagraphs: [
            { index: p.index, text: split ? split[2].trim() : p.text, headingLevel: 0 },
          ],
        }
      })
    }
  }

  // 5. 组装最多 8 个清晰、可直接展示在大屏上的流程步骤
  const selected = candidateBlocks.slice(0, 8)
  const steps = selected.map((blk, idx) => {
    const bodyText = blk.bodyParagraphs.map((b) => b.text).join('\n').trim()
    const combined = `${blk.cleanHeading}。${bodyText}`
    const firstSentence =
      bodyText
        .split(/[。\n]/)
        .map((s) => s.trim())
        .find((s) => s.length >= 4) || blk.cleanHeading

    const materials =
      extractClause(
        bodyText,
        ['材料', '台账', '记录', '清单', '表', '证明', '装备', '工具', '通讯', '报告', '归档', '档案', '照片'],
        '按预案/制度规定做好现场记录与相关资料准备'
      )

    const timeframe =
      extractClause(
        bodyText,
        ['立即', '第一时间', '分钟', '小时', '当日', '当天', '工作日', '及时', '持续', '每月', '每季', '每半年', '24小时'],
        '按制度规定时限及时落实'
      )

    const responsible = extractResponsible(combined, defaultDept)

    return {
      id: `step-auto-${idx + 1}`,
      stepNumber: String(idx + 1).padStart(2, '0'),
      title: blk.cleanHeading || `关键步骤 ${idx + 1}`,
      summary: firstSentence.length > 60 ? `${firstSentence.slice(0, 60)}…` : firstSentence,
      details: bodyText || blk.heading,
      materials,
      timeframe,
      responsible,
      sourceParagraphIndex: blk.sourceParagraphIndex,
    }
  })

  return steps
}

/**
 * 统一入口：从文档段落与标题中智能识别相关工作流程 + 目录大纲
 */
export function analyzeDocumentForWorkflows({ title, paragraphs, plainText }) {
  const { category, department, icon } = inferCategoryAndIcon(title, plainText)

  // 提取可点击跳转的章节目录
  const outline = paragraphs
    .filter((p) => p.headingLevel === 1 || p.headingLevel === 2)
    .slice(0, 24)
    .map((p) => ({
      index: p.index,
      level: p.headingLevel,
      title: p.text,
    }))

  const periodicTiers = tryRecognizePeriodicTiers(paragraphs, plainText, department)
  const steps = recognizeStepWorkflow(paragraphs, department)

  // 若周期层级识别丰富且不是以多步骤应急处置为主，采用 periodic 模式；否则采用 steps 模式
  const preferPeriodic =
    Boolean(periodicTiers) &&
    !/应急预案|火情处置|应急处置|采伐许可/.test(title) &&
    (steps.length < 3 || /巡林|制度|周期|提醒/.test(title))

  const mode = preferPeriodic ? 'periodic' : 'steps'
  const recognizedCount = mode === 'periodic' ? (periodicTiers?.length || 0) : steps.length

  const summary =
    mode === 'periodic'
      ? `从《${title}》中智能识别出 ${periodicTiers.length} 个周期分级工作节点，可直接关联原文查看。`
      : recognizedCount > 0
        ? `从《${title}》中智能识别出 ${steps.length} 个关键工作步骤，涵盖责任分工、时限与归档要求。`
        : `已完成《${title}》正文解析（共 ${paragraphs.length} 段），暂未检测到明显编号流程，可在后台手动补充步骤。`

  const note =
    extractClause(
      plainText,
      ['注意', '严禁', '原则', '安全第一', '归档备查', '生命至上'],
      `本流程由文件《${title}》智能识别生成，点击上方「打开关联原文件」可随时核对原文条款。`
    )

  return {
    inferredCategory: category,
    inferredDepartment: department,
    outline,
    recognizedWorkflow: {
      title: title.replace(/\.(docx|pdf|txt|md)$/i, '').trim(),
      shortTitle: title
        .replace(/\.(docx|pdf|txt|md)$/i, '')
        .replace(/^城东街道/, '')
        .trim()
        .slice(0, 10),
      mode,
      badge: '文件智能识别',
      icon,
      summary,
      department,
      note,
      tiers: mode === 'periodic' ? periodicTiers : [],
      steps: mode === 'steps' ? steps : [],
    },
    recognizedCount,
  }
}
