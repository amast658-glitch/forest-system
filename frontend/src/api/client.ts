import type {
  DocumentParagraph,
  DocumentRecord,
  KioskContent,
  RecognizedWorkflowDraft,
  SystemInfo,
} from '../types/content'

const CACHE_KEY = 'cd_forestry_cached_content_v1'
const TOKEN_KEY = 'cd_forestry_admin_token'

export function getStoredToken(): string {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || ''
}

export function setStoredToken(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearStoredToken() {
  sessionStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(TOKEN_KEY)
}

function authHeaders(): Record<string, string> {
  const token = getStoredToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init?.headers || {}),
    },
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok || payload.ok === false) {
    throw new Error(payload.error || `请求失败 (${res.status})`)
  }
  return payload as T
}

export async function fetchContent(): Promise<{ data: KioskContent; fromCache: boolean }> {
  try {
    const res = await requestJson<{ ok: true; data: KioskContent }>('/api/content')
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(res.data))
    } catch {
      // ignore storage quota
    }
    return { data: res.data, fromCache: false }
  } catch (err) {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      return { data: JSON.parse(cached) as KioskContent, fromCache: true }
    }
    throw err
  }
}

export async function fetchMeta(): Promise<{ version: number; updatedAt: string }> {
  return requestJson('/api/meta')
}

export async function fetchSystemInfo(): Promise<SystemInfo> {
  return requestJson<SystemInfo & { ok: true }>('/api/system-info')
}

export async function loginAdmin(password: string): Promise<{ token: string; isDefaultPassword: boolean }> {
  const res = await requestJson<{ ok: true; token: string; isDefaultPassword: boolean }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  })
  setStoredToken(res.token)
  return res
}

export async function checkAuth(): Promise<{ authenticated: boolean; isDefaultPassword: boolean }> {
  return requestJson('/api/auth/check')
}

export async function logoutAdmin(): Promise<void> {
  try {
    await requestJson('/api/auth/logout', { method: 'POST' })
  } finally {
    clearStoredToken()
  }
}

export async function changeAdminPassword(oldPassword: string, newPassword: string): Promise<void> {
  await requestJson('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ oldPassword, newPassword }),
  })
}

export async function saveSiteSettings(
  site: KioskContent['site'],
  heroBanners?: KioskContent['heroBanners']
): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/site', {
    method: 'PUT',
    body: JSON.stringify({ site, heroBanners }),
  })
  return res.data
}

export async function saveKpisAndChart(
  kpis: KioskContent['kpis'],
  annualChart: KioskContent['annualChart']
): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/kpis', {
    method: 'PUT',
    body: JSON.stringify({ kpis, annualChart }),
  })
  return res.data
}

export async function saveUpdates(updates: KioskContent['updates']): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/updates', {
    method: 'PUT',
    body: JSON.stringify({ updates }),
  })
  return res.data
}

export async function saveAchievements(achievements: KioskContent['achievements']): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/achievements', {
    method: 'PUT',
    body: JSON.stringify({ achievements }),
  })
  return res.data
}

export async function saveWorkflows(workflows: KioskContent['workflows']): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/workflows', {
    method: 'PUT',
    body: JSON.stringify({ workflows }),
  })
  return res.data
}

export async function uploadImage(
  dataUrl: string,
  filename: string
): Promise<{ url: string; filename: string; sizeBytes: number }> {
  return requestJson('/api/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl, filename }),
  })
}

export async function fetchDocumentDetail(
  docId: string
): Promise<{ document: DocumentRecord; paragraphs: DocumentParagraph[] }> {
  return requestJson(`/api/documents/${encodeURIComponent(docId)}`)
}

export async function uploadDocument(payload: {
  filename: string
  title?: string
  category?: string
  department?: string
  base64Data: string
  extractedText?: string
}): Promise<{ document: DocumentRecord; paragraphs: DocumentParagraph[]; data: KioskContent }> {
  return requestJson('/api/documents/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function reparseDocument(
  docId: string
): Promise<{ document: DocumentRecord; paragraphs: DocumentParagraph[]; data: KioskContent }> {
  return requestJson(`/api/documents/${encodeURIComponent(docId)}/reparse`, {
    method: 'POST',
  })
}

export async function applyDocumentWorkflow(
  docId: string,
  workflow?: RecognizedWorkflowDraft
): Promise<{ workflowId: string; data: KioskContent }> {
  return requestJson(`/api/documents/${encodeURIComponent(docId)}/apply-workflow`, {
    method: 'POST',
    body: JSON.stringify({ workflow }),
  })
}

export async function deleteDocument(docId: string): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>(
    `/api/documents/${encodeURIComponent(docId)}`,
    { method: 'DELETE' }
  )
  return res.data
}

export async function exportBackupBlob(): Promise<Blob> {
  const res = await fetch('/api/backup/export', {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error('导出备份失败，请确认登录状态')
  return res.blob()
}

export async function importBackupData(data: KioskContent): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/backup/import', {
    method: 'POST',
    body: JSON.stringify({ data }),
  })
  return res.data
}

export async function resetSeedData(): Promise<KioskContent> {
  const res = await requestJson<{ ok: true; data: KioskContent }>('/api/backup/reset', {
    method: 'POST',
  })
  return res.data
}
