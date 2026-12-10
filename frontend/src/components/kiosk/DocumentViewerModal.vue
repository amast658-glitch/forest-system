<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  GitBranch,
  ListTree,
  Sparkles,
  Type,
  X,
} from 'lucide-vue-next'
import type { DocumentParagraph, DocumentRecord } from '../../types/content'
import { fetchDocumentDetail } from '../../api/client'
import { formatBytes } from '../../utils/imageCompress'

const props = defineProps<{
  docId: string
  allowDownload?: boolean
  showJumpToWorkflow?: boolean
}>()

const emit = defineEmits<{
  close: []
  jumpWorkflow: [workflowId: string]
}>()

const loading = ref(true)
const errMsg = ref('')
const doc = ref<DocumentRecord | null>(null)
const paragraphs = ref<DocumentParagraph[]>([])

const viewMode = ref<'text' | 'pdf'>('text')
const sideTab = ref<'workflow' | 'outline'>('workflow')
const fontScale = ref<'normal' | 'large' | 'xlarge'>('large')
const highlightedParagraphIdx = ref<number | null>(null)

const readingBodyClass = computed(() => {
  if (fontScale.value === 'xlarge') return 'text-2xl leading-loose'
  if (fontScale.value === 'large') return 'text-xl leading-relaxed'
  return 'text-base leading-relaxed'
})

const recognizedItems = computed(() => {
  const wf = doc.value?.recognizedWorkflow
  if (!wf) return []
  if (wf.mode === 'periodic') {
    return wf.tiers.map((t, idx) => ({
      key: t.id || `tier-${idx}`,
      badge: t.frequency,
      title: t.level,
      summary: t.lead,
      meta: t.archiveRequirement,
      sourceParagraphIndex: t.sourceParagraphIndex,
    }))
  }
  return wf.steps.map((s, idx) => ({
    key: s.id || `step-${idx}`,
    badge: `STEP ${s.stepNumber || String(idx + 1).padStart(2, '0')}`,
    title: s.title,
    summary: s.summary,
    meta: s.responsible ? `责任：${s.responsible}` : s.timeframe,
    sourceParagraphIndex: s.sourceParagraphIndex,
  }))
})

const highlightedSet = computed(() => {
  const set = new Set<number>()
  for (const item of recognizedItems.value) {
    if (typeof item.sourceParagraphIndex === 'number') {
      set.add(item.sourceParagraphIndex)
    }
  }
  return set
})

async function loadDocument() {
  loading.value = true
  errMsg.value = ''
  highlightedParagraphIdx.value = null
  try {
    const res = await fetchDocumentDetail(props.docId)
    doc.value = res.document
    paragraphs.value = res.paragraphs || []
    // 如果是 PDF 且提取文字为空（纯扫描件），默认展示原版 PDF；否则默认大字正文精读或按文件类型决定
    if (res.document.fileType === 'pdf') {
      viewMode.value = res.paragraphs.length > 0 ? 'pdf' : 'pdf'
    } else {
      viewMode.value = 'text'
    }
    sideTab.value = res.document.recognizedCount > 0 ? 'workflow' : 'outline'
  } catch (err) {
    errMsg.value = err instanceof Error ? err.message : '无法加载该文件'
  } finally {
    loading.value = false
  }
}

async function scrollToParagraph(idx?: number) {
  if (typeof idx !== 'number') return
  if (viewMode.value === 'pdf') {
    viewMode.value = 'text'
    await nextTick()
  }
  highlightedParagraphIdx.value = idx
  await nextTick()
  const el = document.getElementById(`doc-para-${idx}`)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

function fileTypeLabel(type?: string) {
  if (type === 'docx') return 'Word 文档 (.docx)'
  if (type === 'pdf') return 'PDF 文件 (.pdf)'
  if (type === 'md') return 'Markdown (.md)'
  return '文本文档 (.txt)'
}

watch(() => props.docId, loadDocument)
onMounted(loadDocument)
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/75 p-4 sm:p-6"
    @click.self="emit('close')"
  >
    <div class="flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white shadow-2xl">
      <!-- 顶部信息与阅读工具栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border bg-forest-50 px-6 py-4">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-forest-700 text-white">
            <FileText class="h-6 w-6" />
          </span>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="truncate text-xl font-extrabold text-forest-900">
                {{ doc?.title || '正在打开文件...' }}
              </h2>
              <span
                v-if="doc"
                class="shrink-0 rounded-full bg-forest-700 px-3 py-0.5 text-xs font-bold text-white"
              >
                {{ doc.category }}
              </span>
              <span
                v-if="doc"
                class="shrink-0 rounded-full border border-canvas-border bg-white px-2.5 py-0.5 text-xs font-semibold text-canvas-muted"
              >
                {{ fileTypeLabel(doc.fileType) }} · {{ formatBytes(doc.sizeBytes) }}
              </span>
            </div>
            <p v-if="doc" class="mt-0.5 text-xs font-medium text-canvas-muted">
              {{ doc.department }} · 上传日期 {{ doc.uploadedAt }} · 共解析 {{ doc.paragraphCount }} 段
            </p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- PDF 模式切换（原版 PDF / 大字正文精读） -->
          <div
            v-if="doc?.fileType === 'pdf'"
            class="flex items-center rounded-full border border-canvas-border bg-white p-1"
          >
            <button
              type="button"
              class="rounded-full px-3.5 py-1.5 text-xs font-bold"
              :class="viewMode === 'pdf' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
              @click="viewMode = 'pdf'"
            >
              原版 PDF 阅览
            </button>
            <button
              type="button"
              class="rounded-full px-3.5 py-1.5 text-xs font-bold"
              :class="viewMode === 'text' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
              @click="viewMode = 'text'"
            >
              大字正文与流程定位
            </button>
          </div>

          <!-- 正文字号调节 -->
          <div
            v-if="viewMode === 'text'"
            class="flex items-center gap-1 rounded-full border border-canvas-border bg-white p-1"
          >
            <span class="flex items-center gap-1 pl-2 pr-1 text-xs font-bold text-canvas-muted">
              <Type class="h-3.5 w-3.5" />字号
            </span>
            <button
              type="button"
              class="rounded-full px-3 py-1 text-xs font-bold"
              :class="fontScale === 'normal' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
              @click="fontScale = 'normal'"
            >
              标准
            </button>
            <button
              type="button"
              class="rounded-full px-3 py-1 text-xs font-bold"
              :class="fontScale === 'large' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
              @click="fontScale = 'large'"
            >
              大字
            </button>
            <button
              type="button"
              class="rounded-full px-3 py-1 text-xs font-bold"
              :class="fontScale === 'xlarge' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
              @click="fontScale = 'xlarge'"
            >
              特大
            </button>
          </div>

          <a
            v-if="allowDownload && doc?.fileUrl"
            :href="doc.fileUrl"
            :download="doc.fileName"
            class="flex items-center gap-1.5 rounded-full border border-forest-600 bg-white px-4 py-2 text-xs font-bold text-forest-800 hover:bg-forest-50"
          >
            <Download class="h-4 w-4" />
            <span>下载原文件</span>
          </a>

          <button
            type="button"
            aria-label="关闭文件阅读"
            class="touch-press flex h-11 w-11 items-center justify-center rounded-full border border-canvas-border bg-white text-canvas-ink"
            @click="emit('close')"
          >
            <X class="h-6 w-6" />
          </button>
        </div>
      </div>

      <!-- 主体双栏区：左侧智能流程识别 + 目录，右侧正文/PDF -->
      <div v-if="loading" class="flex flex-1 items-center justify-center text-lg text-canvas-muted">
        正在加载文件内容与流程结构...
      </div>
      <div v-else-if="errMsg" class="flex flex-1 items-center justify-center p-8 text-center text-red-700">
        {{ errMsg }}
      </div>
      <div v-else-if="doc" class="grid flex-1 grid-cols-12 overflow-hidden">
        <!-- 左侧侧栏：本文件识别出的流程 / 章节目录 -->
        <aside class="col-span-4 flex flex-col overflow-hidden border-r border-canvas-border bg-canvas-base/60 xl:col-span-3">
          <div class="grid shrink-0 grid-cols-2 gap-1.5 border-b border-canvas-border bg-white p-2.5">
            <button
              type="button"
              class="touch-press flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold"
              :class="sideTab === 'workflow' ? 'bg-forest-700 text-white shadow-sm' : 'bg-canvas-base text-canvas-ink'"
              @click="sideTab = 'workflow'"
            >
              <Sparkles class="h-4 w-4" />
              <span>识别流程 ({{ recognizedItems.length }})</span>
            </button>
            <button
              type="button"
              class="touch-press flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-bold"
              :class="sideTab === 'outline' ? 'bg-forest-700 text-white shadow-sm' : 'bg-canvas-base text-canvas-ink'"
              @click="sideTab = 'outline'"
            >
              <ListTree class="h-4 w-4" />
              <span>文件目录 ({{ doc.outline.length }})</span>
            </button>
          </div>

          <!-- 识别出的工作流程卡片列表 -->
          <div v-if="sideTab === 'workflow'" class="flex-1 space-y-2.5 overflow-y-auto custom-scroll p-3.5">
            <div class="rounded-xl border border-pine-200 bg-pine-50 px-3.5 py-2.5 text-xs leading-relaxed text-pine-600">
              <strong class="font-bold">点击下方任意步骤</strong>，右侧正文将自动定位并高亮对应的文件原文条款。
            </div>

            <div v-if="recognizedItems.length === 0" class="rounded-2xl border border-canvas-border bg-white p-5 text-center text-sm text-canvas-muted">
              本文件暂未识别出明显编号流程步骤，可直接阅览右侧完整正文。
            </div>

            <button
              v-for="item in recognizedItems"
              :key="item.key"
              type="button"
              class="touch-press w-full rounded-2xl border-2 bg-white p-3.5 text-left"
              :class="
                highlightedParagraphIdx === item.sourceParagraphIndex
                  ? 'border-pine-500 bg-pine-50/70 shadow-sm'
                  : 'border-canvas-border hover:border-forest-300'
              "
              @click="scrollToParagraph(item.sourceParagraphIndex)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="rounded-md bg-forest-700 px-2 py-0.5 text-xs font-extrabold text-white">
                  {{ item.badge }}
                </span>
                <span class="text-xs font-bold text-forest-700">定位原文 →</span>
              </div>
              <div class="mt-2 text-base font-bold text-forest-900">{{ item.title }}</div>
              <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-canvas-muted">
                {{ item.summary }}
              </p>
              <div v-if="item.meta" class="mt-2 border-t border-canvas-border pt-1.5 text-xs font-semibold text-forest-700">
                {{ item.meta }}
              </div>
            </button>
          </div>

          <!-- 章节目录 -->
          <div v-else class="flex-1 space-y-1.5 overflow-y-auto custom-scroll p-3.5">
            <div v-if="doc.outline.length === 0" class="rounded-2xl border border-canvas-border bg-white p-5 text-center text-sm text-canvas-muted">
              未检测到分级标题，请直接上下滑动阅览正文。
            </div>
            <button
              v-for="item in doc.outline"
              :key="item.index"
              type="button"
              class="touch-press block w-full rounded-xl border px-3.5 py-2.5 text-left text-sm"
              :class="[
                item.level === 1 ? 'font-bold text-forest-900' : 'pl-6 font-medium text-canvas-ink',
                highlightedParagraphIdx === item.index
                  ? 'border-pine-500 bg-pine-50'
                  : 'border-transparent bg-white hover:border-forest-200',
              ]"
              @click="scrollToParagraph(item.index)"
            >
              {{ item.title }}
            </button>
          </div>

          <!-- 固定置底的流程图跳转入口（常驻可见，无需滚动查找） -->
          <div
            v-if="showJumpToWorkflow && doc.linkedWorkflowId"
            class="shrink-0 border-t border-canvas-border bg-white p-3"
          >
            <button
              type="button"
              class="touch-press flex w-full items-center justify-center gap-2 rounded-2xl bg-forest-700 px-4 py-3 text-sm font-bold text-white shadow"
              @click="emit('jumpWorkflow', doc.linkedWorkflowId!)"
            >
              <GitBranch class="h-4 w-4 text-pine-300" />
              <span>打开大屏可视化流程图</span>
              <ArrowRight class="h-4 w-4" />
            </button>
          </div>
        </aside>

        <!-- 右侧文件阅读主区 -->
        <div class="col-span-8 flex flex-col overflow-hidden bg-white xl:col-span-9">
          <!-- 原版 PDF 内嵌阅览 -->
          <div v-if="viewMode === 'pdf' && doc.fileType === 'pdf'" class="flex flex-1 flex-col overflow-hidden bg-canvas-base">
            <iframe
              :src="`${doc.fileUrl}#toolbar=0&navpanes=0&view=FitH`"
              :title="doc.title"
              class="h-full w-full border-0"
            />
          </div>

          <!-- 政务公文大字精读区（DOCX / TXT / MD / PDF 提取正文） -->
          <div v-else class="flex-1 overflow-y-auto custom-scroll px-8 py-7 sm:px-12">
            <div v-if="paragraphs.length === 0" class="rounded-2xl border border-pine-200 bg-pine-50 p-8 text-center">
              <BookOpen class="mx-auto h-10 w-10 text-pine-500" />
              <div class="mt-3 text-lg font-bold text-forest-900">未提取到可复制文字层</div>
              <p class="mt-1.5 text-sm text-canvas-muted">
                该 PDF 可能为纯图片扫描件，请点击上方「原版 PDF 阅览」直接查看原始页面。
              </p>
            </div>

            <div v-else class="mx-auto max-w-4xl space-y-3.5 pb-8">
              <div
                v-for="p in paragraphs"
                :id="`doc-para-${p.index}`"
                :key="p.index"
                class="rounded-2xl px-4 py-2.5 transition-colors"
                :class="[
                  highlightedParagraphIdx === p.index
                    ? 'border-2 border-pine-500 bg-pine-50 shadow-sm'
                    : highlightedSet.has(p.index)
                      ? 'border border-forest-200 bg-forest-50/60'
                      : 'border border-transparent',
                ]"
              >
                <h3
                  v-if="p.headingLevel === 1"
                  class="text-2xl font-extrabold text-forest-900"
                >
                  {{ p.text }}
                </h3>
                <h4
                  v-else-if="p.headingLevel === 2"
                  class="flex items-center gap-2 text-xl font-bold text-forest-800"
                >
                  <span>{{ p.text }}</span>
                  <span
                    v-if="highlightedSet.has(p.index)"
                    class="rounded-full bg-pine-500 px-2.5 py-0.5 text-xs font-bold text-white"
                  >
                    已识别流程节点
                  </span>
                </h4>
                <p v-else class="text-canvas-ink" :class="readingBodyClass">
                  {{ p.text }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部触控返回条 -->
      <div class="flex shrink-0 items-center justify-between border-t border-canvas-border bg-canvas-base px-6 py-3.5">
        <div class="text-sm font-medium text-canvas-muted">
          <span v-if="doc">
            文件：《{{ doc.title }}》 · 已智能识别 <strong class="text-forest-800">{{ doc.recognizedCount }}</strong> 个相关流程节点
          </span>
        </div>
        <button
          type="button"
          class="touch-press rounded-2xl bg-forest-700 px-8 py-3 text-base font-bold text-white shadow"
          @click="emit('close')"
        >
          关闭文件，返回上一页
        </button>
      </div>
    </div>
  </div>
</template>
