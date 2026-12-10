/**
 * 浏览器端纯离线 PDF 正文提取器（懒加载 pdfjs-dist，不增加大屏首屏体积，零外网 CDN）
 * 用途：同事上传 .pdf 预案时，在浏览器本地准确提取中文排版段落，供服务端智能识别工作流程与大屏大字精读。
 */
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

export async function extractPdfTextOffline(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

  const buffer = await file.arrayBuffer()
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  })
  const pdf = await loadingTask.promise

  const pageTexts: string[] = []
  const maxPages = Math.min(pdf.numPages, 80)

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const content = await page.getTextContent()

    // 按 Y 坐标近似归行，避免中文断字错乱
    const lines: string[] = []
    let currentLine = ''
    let lastY: number | null = null

    for (const rawItem of content.items) {
      if (!('str' in rawItem)) continue
      const item = rawItem as { str: string; transform?: number[]; hasEOL?: boolean }
      const y = item.transform ? Math.round(item.transform[5]) : null
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
        if (currentLine.trim()) lines.push(currentLine.trim())
        currentLine = item.str
      } else {
        currentLine += item.str
      }
      if (item.hasEOL) {
        if (currentLine.trim()) lines.push(currentLine.trim())
        currentLine = ''
        lastY = null
      } else if (y !== null) {
        lastY = y
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim())
    if (lines.length > 0) {
      pageTexts.push(lines.join('\n'))
    }
  }

  return pageTexts.join('\n')
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取本地文件失败'))
    reader.readAsDataURL(file)
  })
}
