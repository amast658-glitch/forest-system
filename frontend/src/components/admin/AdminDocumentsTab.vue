<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckCircle2,
  Download,
  Eye,
  FileUp,
  GitBranch,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-vue-next'
import type { DocumentRecord, KioskContent, RecognizedWorkflowDraft } from '../../types/content'
import {
  applyDocumentWorkflow,
  deleteDocument,
  reparseDocument,
  uploadDocument,
} from '../../api/client'
import { extractPdfTextOffline, readFileAsBase64 } from '../../utils/pdfExtract'
import { formatBytes } from '../../utils/imageCompress'
import { cloneData } from '../../utils/clone'
import DocumentViewerModal from '../kiosk/DocumentViewerModal.vue'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  updated: [data: KioskContent]
  notify: [msg: string, type?: 'success' | 'error']
}>()

const categories = ['自动识别', '森林防火', '林长制', '林政办证', '有害生物防治', '造林绿化', '林业综合制度']

const customTitle = ref('')
const selectedCategory = ref('自动识别')
const customDepartment = ref('')
const uploading = ref(false)
const uploadStatusText = ref('')

const previewDocId = ref<string | null>(null)
const reviewingDoc = ref<DocumentRecord | null>(null)
const workflowDraft = ref<RecognizedWorkflowDraft | null>(null)
const applying = ref(false)

const documents = computed(() => props.content.documents || [])

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const extMatch = /\.(docx|pdf|txt|md)$/i.exec(file.name)
  if (!extMatch) {
    emit('notify', '请上传 .docx（Word）、.pdf、.txt 或 .md 文件（旧版 .doc 请先另存为 .docx）', 'error')
    input.value = ''
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    emit('notify', '单个文件大小不能超过 20MB', 'error')
    input.value = ''
    return
  }

  uploading.value = true
  try {
    let extractedText = ''
    if (extMatch[1].toLowerCase() === 'pdf') {
      uploadStatusText.value = '正在本地离线提取 PDF 正文文字（无需联网）...'
      try {
        extractedText = await extractPdfTextOffline(file)
      } catch (pdfErr) {
        console.warn('PDF text extraction fallback:', pdfErr)
        extractedText = ''
      }
    } else {
      uploadStatusText.value = '正在上传并智能解析文档中的工作流程...'
    }

    const base64Data = await readFileAsBase64(file)
    uploadStatusText.value = '正在服务端分析章节结构与工作流程...'

    const res = await uploadDocument({
      filename: file.name,
      title: customTitle.value.trim() || undefined,
      category: selectedCategory.value === '自动识别' ? undefined : selectedCategory.value,
      department: customDepartment.value.trim() || undefined,
      base64Data,
      extractedText,
    })

    emit('updated', res.data)
    customTitle.value = ''
    selectedCategory.value = '自动识别'
    customDepartment.value = ''

    // 上传后立刻弹出识别结果预览，方便同事一键同步到大屏工作流程
    openReview(res.document)
    emit(
      'notify',
      res.document.recognizedCount > 0
        ? `文件上传成功！已自动识别出 ${res.document.recognizedCount} 个工作流程节点，可一键发布到大屏`
        : '文件已上传并存入文件库，可直接打开查看全文'
    )
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '文件上传解析失败', 'error')
  } finally {
    uploading.value = false
    uploadStatusText.value = ''
    input.value = ''
  }
}

function openReview(doc: DocumentRecord) {
  reviewingDoc.value = doc
  workflowDraft.value = cloneData(doc.recognizedWorkflow)
}

async function handleReparse(doc: DocumentRecord) {
  try {
    const res = await reparseDocument(doc.id)
    emit('updated', res.data)
    if (reviewingDoc.value?.id === doc.id && res.document) {
      openReview(res.document)
    }
    emit('notify', `重新识别完成：检测到 ${res.document?.recognizedCount || 0} 个流程节点`)
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '重新识别失败', 'error')
  }
}

async function handleApplyWorkflow() {
  if (!reviewingDoc.value || !workflowDraft.value) return
  if (!workflowDraft.value.title.trim()) {
    emit('notify', '请填写流程标题', 'error')
    return
  }
  applying.value = true
  try {
    const res = await applyDocumentWorkflow(reviewingDoc.value.id, workflowDraft.value)
    emit('updated', res.data)
    const updatedDoc = (res.data.documents || []).find((d) => d.id === reviewingDoc.value?.id)
    if (updatedDoc) reviewingDoc.value = updatedDoc
    emit('notify', '已同步至大屏「林业工作流程」并双向关联原文件！')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '同步流程失败', 'error')
  } finally {
    applying.value = false
  }
}

async function handleDelete(doc: DocumentRecord) {
  if (!window.confirm(`确定删除文件《${doc.title}》吗？删除后大屏将无法再打开该文件。`)) {
    return
  }
  try {
    const next = await deleteDocument(doc.id)
    emit('updated', next)
    if (reviewingDoc.value?.id === doc.id) {
      reviewingDoc.value = null
      workflowDraft.value = null
    }
    emit('notify', '已删除该文件')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '删除失败', 'error')
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- 板块一：上传文件并自动识别工作流程 -->
    <div class="rounded-2xl border border-canvas-border bg-white p-6 shadow-sm">
      <div class="mb-4 border-b border-canvas-border pb-4">
        <h2 class="text-xl font-bold text-forest-900">上传林业预案 / 制度文件并智能识别工作流程</h2>
        <p class="mt-1 text-sm text-canvas-muted">
          支持上传 <strong>Word (.docx)</strong>、<strong>PDF (.pdf)</strong>、<strong>文本 (.txt / .md)</strong>（最大 20MB）。上传后大屏即可直接打开全文阅览，同时系统自动提取其中的应急处置步骤或周期巡林流程。
        </p>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label class="mb-1 block text-xs font-bold text-canvas-muted">文件显示标题（选填，留空自动用文件名）</label>
          <input
            v-model="customTitle"
            type="text"
            placeholder="例如：城东街道2026年森林防火应急预案"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-canvas-muted">业务分类</label>
          <select
            v-model="selectedCategory"
            class="w-full rounded-xl border border-canvas-border bg-white px-3.5 py-2 text-sm"
          >
            <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
        <div>
          <label class="mb-1 block text-xs font-bold text-canvas-muted">牵头部门（选填，留空自动推断）</label>
          <input
            v-model="customDepartment"
            type="text"
            placeholder="例如：林业站 / 街道森防办"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <label
        class="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-forest-300 bg-forest-50/70 px-6 py-8 text-center transition-colors hover:border-forest-500 hover:bg-forest-50"
      >
        <FileUp class="h-10 w-10 text-forest-700" />
        <div class="mt-2.5 text-base font-bold text-forest-900">
          {{ uploading ? uploadStatusText || '正在上传与智能识别...' : '点击选择要上传的预案或制度文件 (.docx / .pdf / .txt / .md)' }}
        </div>
        <p class="mt-1 text-xs text-canvas-muted">
          纯本地离线解析，无需翻墙或第三方接口；旧版 .doc 请先用 WPS/Word 另存为 .docx
        </p>
        <input
          type="file"
          accept=".docx,.pdf,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          class="hidden"
          :disabled="uploading"
          @change="handleFileSelect"
        />
      </label>
    </div>

    <!-- 板块二：识别结果确认与一键同步到大屏工作流程 -->
    <div
      v-if="reviewingDoc && workflowDraft"
      class="rounded-2xl border-2 border-forest-400 bg-white p-6 shadow-md"
    >
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border pb-4">
        <div>
          <div class="flex items-center gap-2">
            <Sparkles class="h-5 w-5 text-pine-500" />
            <h3 class="text-lg font-extrabold text-forest-900">
              从《{{ reviewingDoc.title }}》智能识别出的工作流程
            </h3>
          </div>
          <p class="mt-0.5 text-xs text-canvas-muted">
            你可以直接微调下方识别出的标题和步骤内容，确认无误后点击右侧按钮一键同步到大屏「工作流程」并关联原文件。
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-xl border border-forest-300 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-800"
            @click="previewDocId = reviewingDoc.id"
          >
            <Eye class="h-4 w-4" />
            <span>查看原文件</span>
          </button>
          <button
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-lg border border-canvas-border text-canvas-muted"
            @click="reviewingDoc = null; workflowDraft = null"
          >
            <X class="h-5 w-5" />
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <label class="text-xs font-bold text-canvas-muted">同步到大屏的流程名称</label>
          <input
            v-model="workflowDraft.title"
            type="text"
            class="mt-1 w-full rounded-xl border border-canvas-border px-3 py-2 text-sm font-bold"
          />
        </div>
        <div>
          <label class="text-xs font-bold text-canvas-muted">牵头部门</label>
          <input
            v-model="workflowDraft.department"
            type="text"
            class="mt-1 w-full rounded-xl border border-canvas-border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label class="text-xs font-bold text-canvas-muted">流程标签</label>
          <input
            v-model="workflowDraft.badge"
            type="text"
            class="mt-1 w-full rounded-xl border border-canvas-border px-3 py-2 text-sm"
          />
        </div>
        <div class="md:col-span-3">
          <label class="text-xs font-bold text-canvas-muted">流程简介</label>
          <input
            v-model="workflowDraft.summary"
            type="text"
            class="mt-1 w-full rounded-xl border border-canvas-border px-3 py-2 text-sm"
          />
        </div>
      </div>

      <!-- 识别出的周期层级 -->
      <div v-if="workflowDraft.mode === 'periodic'" class="mt-4 space-y-3">
        <div class="text-sm font-bold text-forest-800">
          已识别为「周期分级制度」（共 {{ workflowDraft.tiers.length }} 个层级）：
        </div>
        <div
          v-for="(tier, idx) in workflowDraft.tiers"
          :key="tier.id"
          class="rounded-xl border border-canvas-border bg-canvas-base/60 p-4"
        >
          <div class="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <input v-model="tier.frequency" type="text" placeholder="周期" class="rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm font-bold" />
            <input v-model="tier.level" type="text" placeholder="角色层级" class="rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm font-bold" />
            <input v-model="tier.responsible" type="text" placeholder="责任分工" class="rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            <input v-model="tier.archiveRequirement" type="text" placeholder="台账与归档要求" class="rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm md:col-span-3" />
          </div>
          <div class="mt-2 flex justify-end">
            <button type="button" class="text-xs font-bold text-red-600" @click="workflowDraft.tiers.splice(idx, 1)">
              移除此层级
            </button>
          </div>
        </div>
      </div>

      <!-- 识别出的阶梯步骤 -->
      <div v-else class="mt-4 space-y-3">
        <div class="text-sm font-bold text-forest-800">
          已识别为「阶梯分步流程」（共 {{ workflowDraft.steps.length }} 个步骤）：
        </div>
        <div v-if="workflowDraft.steps.length === 0" class="rounded-xl bg-pine-50 p-4 text-sm text-pine-600">
          未自动抽取出编号步骤（如文档为纯扫描 PDF 或无章节编号），但文件已存入文件库可供大屏直接打开查看；你也可以在「林业工作流程」标签页手动新增步骤。
        </div>
        <div
          v-for="(step, idx) in workflowDraft.steps"
          :key="step.id"
          class="rounded-xl border border-canvas-border bg-canvas-base/60 p-4"
        >
          <div class="mb-2 flex items-center justify-between">
            <span class="rounded bg-forest-700 px-2 py-0.5 text-xs font-bold text-white">
              STEP {{ step.stepNumber }}
            </span>
            <button type="button" class="text-xs font-bold text-red-600" @click="workflowDraft.steps.splice(idx, 1)">
              移除此步骤
            </button>
          </div>
          <div class="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <div class="md:col-span-3">
              <label class="text-xs font-semibold text-canvas-muted">步骤标题</label>
              <input v-model="step.title" type="text" placeholder="步骤标题" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm font-bold" />
            </div>
            <div class="md:col-span-3">
              <label class="text-xs font-semibold text-canvas-muted">详细执行内容</label>
              <textarea v-model="step.details" rows="2" placeholder="步骤正文详情" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-semibold text-canvas-muted">所需材料 / 台账</label>
              <input v-model="step.materials" type="text" placeholder="材料/台账" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label class="text-xs font-semibold text-canvas-muted">办理 / 响应时限</label>
              <input v-model="step.timeframe" type="text" placeholder="时限要求" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label class="text-xs font-semibold text-canvas-muted">责任岗位 / 部门</label>
              <input v-model="step.responsible" type="text" placeholder="责任岗位" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-xs" />
            </div>
          </div>
        </div>
      </div>

      <div class="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-canvas-border pt-4">
        <button
          type="button"
          class="rounded-xl border border-canvas-border px-4 py-2.5 text-sm font-bold text-canvas-muted"
          @click="reviewingDoc = null; workflowDraft = null"
        >
          暂不同步（仅保留在文件库）
        </button>
        <button
          type="button"
          :disabled="applying || (workflowDraft.mode === 'steps' ? workflowDraft.steps.length === 0 : workflowDraft.tiers.length === 0)"
          class="flex items-center gap-2 rounded-xl bg-forest-700 px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50"
          @click="handleApplyWorkflow"
        >
          <GitBranch class="h-4 w-4 text-pine-300" />
          <span>
            {{
              applying
                ? '正在同步...'
                : reviewingDoc.linkedWorkflowId
                  ? '更新已关联的大屏工作流程'
                  : '一键发布到大屏「工作流程」并关联原文件'
            }}
          </span>
        </button>
      </div>
    </div>

    <!-- 板块三：已上传文件库列表 -->
    <div class="space-y-3">
      <div class="flex items-center justify-between">
        <h3 class="text-base font-bold text-forest-900">
          已上传预案与制度文件库（共 {{ documents.length }} 份）
        </h3>
      </div>

      <div
        v-if="documents.length === 0"
        class="rounded-2xl border border-canvas-border bg-white p-8 text-center text-sm text-canvas-muted"
      >
        暂无已上传文件，请在上方选择 Word / PDF / TXT 文件上传。
      </div>

      <div
        v-for="doc in documents"
        :key="doc.id"
        class="flex flex-col justify-between gap-4 rounded-2xl border border-canvas-border bg-white p-4 shadow-sm lg:flex-row lg:items-center"
      >
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded bg-forest-700 px-2 py-0.5 text-xs font-extrabold uppercase text-white">
              {{ doc.fileType }}
            </span>
            <span class="rounded bg-forest-100 px-2.5 py-0.5 text-xs font-bold text-forest-800">
              {{ doc.category }}
            </span>
            <span class="rounded bg-pine-100 px-2.5 py-0.5 text-xs font-bold text-pine-600">
              已识别 {{ doc.recognizedCount }} 个流程节点
            </span>
            <span
              v-if="doc.linkedWorkflowId"
              class="flex items-center gap-1 rounded bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800"
            >
              <CheckCircle2 class="h-3.5 w-3.5" />
              已关联大屏流程
            </span>
          </div>
          <h4 class="mt-1.5 text-base font-bold text-forest-900">{{ doc.title }}</h4>
          <p class="mt-0.5 text-xs text-canvas-muted">
            原文件：{{ doc.fileName }} · {{ formatBytes(doc.sizeBytes) }} · {{ doc.department }} · {{ doc.uploadedAt }}
          </p>
        </div>

        <div class="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-forest-300 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-800 hover:bg-forest-100"
            @click="previewDocId = doc.id"
          >
            <Eye class="h-3.5 w-3.5" />
            <span>打开查看</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl bg-forest-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-forest-800"
            @click="openReview(doc)"
          >
            <Sparkles class="h-3.5 w-3.5 text-pine-300" />
            <span>{{ doc.linkedWorkflowId ? '管理识别流程' : '识别并同步流程' }}</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-canvas-border px-3 py-2 text-xs font-bold text-canvas-ink hover:bg-canvas-base"
            title="重新解析识别流程"
            @click="handleReparse(doc)"
          >
            <RefreshCw class="h-3.5 w-3.5" />
            <span>重识别</span>
          </button>
          <a
            :href="doc.fileUrl"
            :download="doc.fileName"
            class="flex items-center gap-1 rounded-xl border border-canvas-border px-3 py-2 text-xs font-bold text-canvas-ink hover:bg-canvas-base"
          >
            <Download class="h-3.5 w-3.5" />
            <span>下载</span>
          </a>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
            @click="handleDelete(doc)"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>
    </div>

    <!-- 后台直接打开文件阅览弹窗 -->
    <DocumentViewerModal
      v-if="previewDocId"
      :doc-id="previewDocId"
      :allow-download="true"
      :show-jump-to-workflow="false"
      @close="previewDocId = null"
    />
  </div>
</template>
