/**
 * 浏览器端 Canvas 自动压缩图片（默认最大宽 1920px，输出 WebP 约 150-300KB）
 * 目的：
 * 1. 同事手机直拍 5~10MB 原图上传前自动压轻，保护一体机 128GB 硬盘和 4GB 内存；
 * 2. 服务端零原生编译依赖（无需安装 sharp），跨 Windows/Linux 稳定运行。
 */

export interface CompressedImageResult {
  dataUrl: string
  originalBytes: number
  compressedBytes: number
  width: number
  height: number
  filename: string
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export async function compressImageFile(
  file: File,
  maxWidth = 1920,
  maxHeight = 1280,
  quality = 0.82
): Promise<CompressedImageResult> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('无法读取该图片，请确认是有效的图片文件'))
      el.src = objectUrl
    })

    let targetW = img.naturalWidth || img.width
    let targetH = img.naturalHeight || img.height
    const scale = Math.min(1, maxWidth / targetW, maxHeight / targetH)
    targetW = Math.max(1, Math.round(targetW * scale))
    targetH = Math.max(1, Math.round(targetH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器不支持 Canvas 图片处理')

    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, targetW, targetH)
    ctx.drawImage(img, 0, 0, targetW, targetH)

    // 优先输出 WebP，如旧浏览器不支持则回退 JPEG
    let dataUrl = canvas.toDataURL('image/webp', quality)
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality)
    }

    const base64Part = dataUrl.split(',')[1] || ''
    const compressedBytes = Math.round((base64Part.length * 3) / 4)

    return {
      dataUrl,
      originalBytes: file.size,
      compressedBytes,
      width: targetW,
      height: targetH,
      filename: file.name,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
