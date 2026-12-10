export interface SiteSettings {
  stationName: string
  subtitle: string
  slogan: string
  stationIntro: string
  dutyStatus: string
  servicePhone: string
  officeAddress: string
  officeHours: string
  noticeTicker: string[]
  idleTimeoutSeconds: number
  showPlaceholderBadge: boolean
}

export interface HeroBanner {
  id: string
  title: string
  subtitle: string
  tag: string
  image: string
}

export interface KpiCard {
  id: string
  label: string
  value: string
  unit: string
  trend: string
  icon: 'trees' | 'compass' | 'shield' | 'sprout' | 'award' | 'users'
  accent: 'forest' | 'emerald' | 'pine' | 'teal'
}

export interface QuarterStat {
  label: string
  patrols: number
  completionRate: number
  greenArea: number
}

export interface AnnualChartData {
  title: string
  subtitle: string
  unitLeft: string
  unitRight: string
  quarters: QuarterStat[]
}

export interface AchievementItem {
  id: string
  title: string
  category: string
  year: string
  highlightMetric: string
  summary: string
  details: string
  coverImage: string
  gallery: string[]
  featured: boolean
  order: number
}

export interface UpdateItem {
  id: string
  title: string
  category: string
  date: string
  author: string
  pinned: boolean
  summary: string
  content: string
  coverImage: string
  images: string[]
}

export interface WorkflowTier {
  id: string
  frequency: string
  level: string
  accent: 'forest' | 'emerald' | 'pine'
  lead: string
  actions: string[]
  archiveRequirement: string
  responsible: string
  sourceParagraphIndex?: number
}

export interface WorkflowStep {
  id: string
  stepNumber: string
  title: string
  summary: string
  details: string
  materials: string
  timeframe: string
  responsible: string
  sourceParagraphIndex?: number
}

export interface WorkflowItem {
  id: string
  title: string
  shortTitle: string
  mode: 'periodic' | 'steps'
  badge: string
  icon: string
  summary: string
  department: string
  note: string
  tiers: WorkflowTier[]
  steps: WorkflowStep[]
  sourceDocumentId?: string
  sourceDocumentTitle?: string
}

export interface DocumentParagraph {
  index: number
  text: string
  headingLevel: number
}

export interface DocumentOutlineItem {
  index: number
  level: number
  title: string
}

export interface RecognizedWorkflowDraft {
  title: string
  shortTitle: string
  mode: 'periodic' | 'steps'
  badge: string
  icon: string
  summary: string
  department: string
  note: string
  tiers: WorkflowTier[]
  steps: WorkflowStep[]
}

export interface DocumentRecord {
  id: string
  title: string
  fileName: string
  storedName: string
  fileType: 'docx' | 'pdf' | 'txt' | 'md'
  mimeType: string
  category: string
  department: string
  sizeBytes: number
  fileUrl: string
  uploadedAt: string
  paragraphCount: number
  outline: DocumentOutlineItem[]
  recognizedWorkflow: RecognizedWorkflowDraft
  recognizedCount: number
  linkedWorkflowId?: string
  isDemo?: boolean
}

export interface KioskContent {
  version: number
  updatedAt: string
  site: SiteSettings
  heroBanners: HeroBanner[]
  kpis: KpiCard[]
  annualChart: AnnualChartData
  achievements: AchievementItem[]
  updates: UpdateItem[]
  workflows: WorkflowItem[]
  documents?: DocumentRecord[]
}

export interface LanUrlInfo {
  interface: string
  ip: string
  kioskUrl: string
  adminUrl: string
}

export interface SystemInfo {
  port: number
  hostname: string
  lanUrls: LanUrlInfo[]
  localAdminUrl: string
  serverRssMB: number
  uptimeSeconds: number
  uploads: { count: number; totalBytes: number }
  meta: { version: number; updatedAt: string }
  isDefaultPassword: boolean
}

export type KioskTab = 'overview' | 'achievements' | 'updates' | 'workflows'
