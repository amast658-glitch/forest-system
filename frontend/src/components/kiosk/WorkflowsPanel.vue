<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  Archive,
  ArrowRight,
  BellRing,
  BookOpen,
  Bug,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  FileText,
  Flame,
  FolderOpen,
  Footprints,
  GitBranch,
  Layers,
  Sparkles,
  UserCheck,
} from 'lucide-vue-next'
import type { DocumentRecord, KioskContent, WorkflowItem } from '../../types/content'
import { formatBytes } from '../../utils/imageCompress'

const props = defineProps<{
  content: KioskContent
  initialWorkflowId?: string | null
  initialSubTab?: 'workflows' | 'documents' | null
}>()

const emit = defineEmits<{
  consumedInitial: []
  openDocument: [docId: string]
}>()

const subTab = ref<'workflows' | 'documents'>('workflows')
const activeWorkflowId = ref<string>(props.content.workflows[0]?.id || '')
const selectedTierIdx = ref(0)
const selectedStepIdx = ref(0)
const selectedDocCategory = ref('全部文件')

const documents = computed<DocumentRecord[]>(() => props.content.documents || [])

const docCategories = computed(() => {
  const set = new Set<string>(['全部文件'])
  for (const d of documents.value) {
    if (d.category) set.add(d.category)
  }
  return Array.from(set)
})

const filteredDocuments = computed(() => {
  if (selectedDocCategory.value === '全部文件') return documents.value
  return documents.value.filter((d) => d.category === selectedDocCategory.value)
})

watch(
  () => props.initialSubTab,
  (mode) => {
    if (mode === 'documents' || mode === 'workflows') {
      subTab.value = mode
      emit('consumedInitial')
    }
  },
  { immediate: true }
)

watch(
  () => props.initialWorkflowId,
  (id) => {
    if (id && props.content.workflows.some((w) => w.id === id)) {
      subTab.value = 'workflows'
      activeWorkflowId.value = id
      selectedTierIdx.value = 0
      selectedStepIdx.value = 0
      emit('consumedInitial')
    }
  },
  { immediate: true }
)

watch(
  () => props.content.workflows,
  (list) => {
    if (list.length > 0 && !list.some((w) => w.id === activeWorkflowId.value)) {
      activeWorkflowId.value = list[0].id
      selectedTierIdx.value = 0
      selectedStepIdx.value = 0
    }
  }
)

const activeWorkflow = computed<WorkflowItem | null>(() => {
  return (
    props.content.workflows.find((w) => w.id === activeWorkflowId.value) ||
    props.content.workflows[0] ||
    null
  )
})

const currentTier = computed(() => {
  if (!activeWorkflow.value || activeWorkflow.value.tiers.length === 0) return null
  return activeWorkflow.value.tiers[selectedTierIdx.value] || activeWorkflow.value.tiers[0]
})

const currentStep = computed(() => {
  if (!activeWorkflow.value || activeWorkflow.value.steps.length === 0) return null
  return activeWorkflow.value.steps[selectedStepIdx.value] || activeWorkflow.value.steps[0]
})

function selectWorkflow(id: string) {
  subTab.value = 'workflows'
  activeWorkflowId.value = id
  selectedTierIdx.value = 0
  selectedStepIdx.value = 0
}

function getWorkflowIcon(icon: string) {
  const map: Record<string, unknown> = {
    'calendar-check': CalendarCheck,
    flame: Flame,
    'file-check': FileCheck2,
    bug: Bug,
    layers: Layers,
  }
  return map[icon] || GitBranch
}

function getTierTheme(accent: string) {
  if (accent === 'pine') {
    return {
      pill: 'bg-pine-500 text-white',
      borderActive: 'border-pine-500 bg-pine-50/90 shadow-kiosk',
      ring: 'ring-2 ring-pine-300',
      title: 'text-pine-600',
      bullet: 'bg-pine-500',
    }
  }
  if (accent === 'emerald') {
    return {
      pill: 'bg-emerald-600 text-white',
      borderActive: 'border-emerald-600 bg-emerald-50/90 shadow-kiosk',
      ring: 'ring-2 ring-emerald-200',
      title: 'text-emerald-800',
      bullet: 'bg-emerald-600',
    }
  }
  return {
    pill: 'bg-forest-700 text-white',
    borderActive: 'border-forest-600 bg-forest-50/95 shadow-kiosk',
    ring: 'ring-2 ring-forest-200',
    title: 'text-forest-800',
    bullet: 'bg-forest-600',
  }
}

function previewRecognizedLabels(doc: DocumentRecord): string[] {
  const wf = doc.recognizedWorkflow
  if (!wf) return []
  if (wf.mode === 'periodic') {
    return wf.tiers.slice(0, 3).map((t) => `${t.frequency}·${t.level}`)
  }
  return wf.steps.slice(0, 3).map((s) => `${s.stepNumber} ${s.title}`)
}
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-hidden">
    <!-- 顶部子模式切换条：流程图解 / 制度与预案文件库 -->
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white px-5 py-3 shadow-kiosk">
      <div class="flex items-center gap-2.5">
        <button
          type="button"
          class="touch-press flex items-center gap-2 rounded-xl px-5 py-2.5 text-base font-extrabold"
          :class="
            subTab === 'workflows'
              ? 'bg-forest-700 text-white shadow'
              : 'border border-canvas-border bg-canvas-base text-forest-900 hover:border-forest-300'
          "
          @click="subTab = 'workflows'"
        >
          <GitBranch class="h-5 w-5" />
          <span>工作流程图解 ({{ content.workflows.length }})</span>
        </button>

        <button
          type="button"
          class="touch-press flex items-center gap-2 rounded-xl px-5 py-2.5 text-base font-extrabold"
          :class="
            subTab === 'documents'
              ? 'bg-forest-700 text-white shadow'
              : 'border border-canvas-border bg-canvas-base text-forest-900 hover:border-forest-300'
          "
          @click="subTab = 'documents'"
        >
          <FolderOpen class="h-5 w-5" />
          <span>预案与制度文件库 ({{ documents.length }})</span>
        </button>
      </div>

      <p class="hidden text-sm font-medium text-canvas-muted lg:block">
        {{
          subTab === 'workflows'
            ? '支持查看各业务办理流程与周期制度；已关联预案的流程可直接打开原文件'
            : '点击任意预案/制度文件可大字全文阅读，并直接查看从文件中智能识别出的工作流程'
        }}
      </p>
    </div>

    <!-- 视图 A：工作流程图解 -->
    <div v-if="subTab === 'workflows'" class="grid flex-1 grid-cols-12 gap-4 overflow-hidden">
      <!-- 左侧：大屏触控流程目录 -->
      <div class="col-span-4 flex flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk xl:col-span-3">
        <div class="mb-3 flex items-center gap-3 border-b border-canvas-border pb-3">
          <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-600 text-white">
            <GitBranch class="h-5 w-5" />
          </span>
          <div>
            <h2 class="text-lg font-bold text-forest-900">流程清单</h2>
            <p class="text-xs text-canvas-muted">轻触切换不同制度与指引</p>
          </div>
        </div>

        <div class="flex-1 space-y-2.5 overflow-y-auto custom-scroll pr-1">
          <button
            v-for="wf in content.workflows"
            :key="wf.id"
            type="button"
            class="touch-press flex w-full items-start gap-3 rounded-2xl border-2 p-3.5 text-left"
            :class="
              activeWorkflow?.id === wf.id
                ? 'border-forest-600 bg-forest-50 shadow-sm'
                : 'border-canvas-border bg-canvas-base/50 hover:border-forest-300'
            "
            @click="selectWorkflow(wf.id)"
          >
            <span
              class="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              :class="
                activeWorkflow?.id === wf.id
                  ? 'bg-forest-700 text-white'
                  : 'border border-canvas-border bg-white text-forest-700'
              "
            >
              <component :is="getWorkflowIcon(wf.icon)" class="h-5 w-5" />
            </span>
            <div class="min-w-0 flex-1">
              <div class="text-base font-bold text-forest-900">{{ wf.title }}</div>
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  class="rounded-full px-2.5 py-0.5 text-xs font-bold"
                  :class="
                    wf.mode === 'periodic'
                      ? 'bg-pine-100 text-pine-600'
                      : 'border border-canvas-border bg-white text-canvas-muted'
                  "
                >
                  {{ wf.badge || (wf.mode === 'periodic' ? '分级周期机制' : '阶梯办事流程') }}
                </span>
                <span
                  v-if="wf.sourceDocumentId"
                  class="rounded-full bg-forest-100 px-2 py-0.5 text-xs font-bold text-forest-700"
                >
                  含原文件
                </span>
              </div>
            </div>
          </button>
        </div>
      </div>

      <!-- 右侧：流程可视化主舞台 -->
      <div
        v-if="activeWorkflow"
        class="col-span-8 flex flex-col gap-4 overflow-y-auto custom-scroll pr-1 xl:col-span-9"
      >
        <!-- 流程头卡 -->
        <div class="shrink-0 rounded-3xl border border-canvas-border bg-white px-7 py-5 shadow-kiosk">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-3">
              <h2 class="text-2xl font-extrabold text-forest-900 xl:text-3xl">
                {{ activeWorkflow.title }}
              </h2>
              <span
                class="rounded-full px-3.5 py-1 text-sm font-bold"
                :class="
                  activeWorkflow.mode === 'periodic'
                    ? 'bg-forest-700 text-white'
                    : 'bg-pine-100 text-pine-600'
                "
              >
                {{ activeWorkflow.mode === 'periodic' ? '周期分级闭环机制' : '标准分步办理流程' }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <button
                v-if="activeWorkflow.sourceDocumentId"
                type="button"
                class="touch-press flex items-center gap-2 rounded-xl bg-pine-500 px-4 py-2 text-sm font-extrabold text-white shadow hover:bg-pine-600"
                @click="emit('openDocument', activeWorkflow.sourceDocumentId!)"
              >
                <BookOpen class="h-4 w-4" />
                <span>打开关联原文件</span>
              </button>
              <span class="rounded-xl border border-forest-200 bg-forest-50 px-4 py-2 text-sm font-bold text-forest-800">
                牵头单位：{{ activeWorkflow.department }}
              </span>
            </div>
          </div>
          <p class="mt-2.5 text-base leading-relaxed text-canvas-muted">
            {{ activeWorkflow.summary }}
          </p>
        </div>

        <!-- 模式 1：周期分级流程视图（如「林长巡林制度」） -->
        <template v-if="activeWorkflow.mode === 'periodic'">
          <div class="flex shrink-0 items-center justify-around rounded-2xl border border-forest-200 bg-forest-700 px-6 py-3.5 text-white shadow-sm">
            <div class="flex items-center gap-2.5 text-base font-bold">
              <BellRing class="h-5 w-5 text-pine-300" />
              <span>① 林长办按周期定向提醒</span>
            </div>
            <ArrowRight class="h-5 w-5 text-forest-200" />
            <div class="flex items-center gap-2.5 text-base font-bold">
              <Footprints class="h-5 w-5 text-pine-300" />
              <span>② 对应层级林长实地巡林</span>
            </div>
            <ArrowRight class="h-5 w-5 text-forest-200" />
            <div class="flex items-center gap-2.5 text-base font-bold">
              <Archive class="h-5 w-5 text-pine-300" />
              <span>③ 台账记录与同步整理归档</span>
            </div>
          </div>

          <div
            class="grid shrink-0 gap-4"
            :class="activeWorkflow.tiers.length <= 2 ? 'grid-cols-2' : 'grid-cols-3'"
          >
            <button
              v-for="(tier, idx) in activeWorkflow.tiers"
              :key="tier.id"
              type="button"
              class="touch-press flex flex-col justify-between rounded-3xl border-2 p-5 text-left"
              :class="
                idx === selectedTierIdx
                  ? `${getTierTheme(tier.accent).borderActive} ${getTierTheme(tier.accent).ring}`
                  : 'border-canvas-border bg-white hover:border-forest-300'
              "
              @click="selectedTierIdx = idx"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <span
                    class="shrink-0 whitespace-nowrap rounded-full px-4 py-1 text-base font-extrabold shadow-sm"
                    :class="getTierTheme(tier.accent).pill"
                  >
                    {{ tier.frequency }}
                  </span>
                  <span class="shrink-0 whitespace-nowrap text-xs font-bold text-canvas-muted">第 {{ idx + 1 }} 层级</span>
                </div>

                <h3 class="mt-3.5 text-2xl font-extrabold" :class="getTierTheme(tier.accent).title">
                  {{ tier.level }}
                </h3>
                <p class="mt-1 text-sm font-semibold text-canvas-ink">
                  {{ tier.lead }}
                </p>

                <ul class="mt-4 space-y-2.5">
                  <li
                    v-for="(act, aIdx) in tier.actions"
                    :key="aIdx"
                    class="flex items-start gap-2.5 text-sm leading-relaxed text-canvas-ink"
                  >
                    <span
                      class="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      :class="getTierTheme(tier.accent).bullet"
                    />
                    <span>{{ act }}</span>
                  </li>
                </ul>
              </div>

              <div class="mt-4 border-t border-canvas-border pt-3 text-xs font-bold text-forest-700">
                {{ idx === selectedTierIdx ? '● 当前查看层级详解' : '轻触查看台账与归档要求 →' }}
              </div>
            </button>
          </div>

          <div
            v-if="currentTier"
            class="grid shrink-0 grid-cols-12 gap-4 rounded-3xl border border-canvas-border bg-white p-6 shadow-kiosk"
          >
            <div class="col-span-7 rounded-2xl border border-pine-200 bg-pine-50 p-5">
              <div class="flex items-center gap-2 text-base font-bold text-pine-600">
                <Archive class="h-5 w-5" />
                <span>{{ currentTier.frequency }} · {{ currentTier.level }} — 台账与归档要求</span>
              </div>
              <p class="mt-2.5 text-lg font-semibold leading-relaxed text-canvas-ink">
                {{ currentTier.archiveRequirement }}
              </p>
            </div>

            <div class="col-span-5 rounded-2xl border border-forest-100 bg-forest-50/80 p-5">
              <div class="flex items-center gap-2 text-base font-bold text-forest-800">
                <UserCheck class="h-5 w-5" />
                <span>责任分工与衔接</span>
              </div>
              <p class="mt-2.5 text-base font-semibold leading-relaxed text-canvas-ink">
                {{ currentTier.responsible }}
              </p>
            </div>
          </div>
        </template>

        <!-- 模式 2：阶梯步骤流程视图 -->
        <template v-else>
          <div
            class="grid shrink-0 gap-3"
            :class="activeWorkflow.steps.length <= 3 ? 'grid-cols-3' : 'grid-cols-4'"
          >
            <button
              v-for="(step, idx) in activeWorkflow.steps"
              :key="step.id"
              type="button"
              class="touch-press relative flex flex-col justify-between rounded-2xl border-2 p-4 text-left"
              :class="
                idx === selectedStepIdx
                  ? 'border-forest-600 bg-forest-700 text-white shadow-kiosk'
                  : 'border-canvas-border bg-white text-canvas-ink hover:border-forest-300'
              "
              @click="selectedStepIdx = idx"
            >
              <div class="flex items-center justify-between">
                <span
                  class="rounded-lg px-2.5 py-0.5 text-sm font-extrabold tabular-nums"
                  :class="
                    idx === selectedStepIdx
                      ? 'bg-pine-500 text-white'
                      : 'bg-forest-100 text-forest-800'
                  "
                >
                  STEP {{ step.stepNumber || String(idx + 1).padStart(2, '0') }}
                </span>
                <CheckCircle2 v-if="idx < selectedStepIdx" class="h-5 w-5 text-forest-500" />
              </div>
              <h3 class="mt-3 text-lg font-bold leading-snug">
                {{ step.title }}
              </h3>
              <p
                class="mt-1.5 line-clamp-2 text-xs leading-relaxed"
                :class="idx === selectedStepIdx ? 'text-forest-100' : 'text-canvas-muted'"
              >
                {{ step.summary }}
              </p>
            </button>
          </div>

          <div
            v-if="currentStep"
            class="flex flex-1 flex-col justify-between rounded-3xl border border-canvas-border bg-white p-7 shadow-kiosk"
          >
            <div>
              <div class="flex items-center justify-between gap-4">
                <div class="flex items-center gap-3">
                  <span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700 text-xl font-extrabold text-white tabular-nums">
                    {{ currentStep.stepNumber || String(selectedStepIdx + 1).padStart(2, '0') }}
                  </span>
                  <div>
                    <h3 class="text-2xl font-extrabold text-forest-900">{{ currentStep.title }}</h3>
                    <p class="text-base font-medium text-forest-700">{{ currentStep.summary }}</p>
                  </div>
                </div>
              </div>

              <div class="mt-5 whitespace-pre-line rounded-2xl border border-forest-100 bg-forest-50/60 p-5 text-lg leading-relaxed text-canvas-ink">
                {{ currentStep.details }}
              </div>

              <div class="mt-5 grid grid-cols-3 gap-4">
                <div class="rounded-2xl border border-canvas-border bg-canvas-base p-4">
                  <div class="flex items-center gap-2 text-sm font-bold text-forest-800">
                    <ClipboardList class="h-4 w-4 text-forest-600" />
                    <span>所需材料 / 台账</span>
                  </div>
                  <p class="mt-2 text-base font-semibold text-canvas-ink">
                    {{ currentStep.materials || '按现场要求准备' }}
                  </p>
                </div>
                <div class="rounded-2xl border border-canvas-border bg-canvas-base p-4">
                  <div class="flex items-center gap-2 text-sm font-bold text-pine-600">
                    <Clock class="h-4 w-4 text-pine-500" />
                    <span>办理 / 响应时限</span>
                  </div>
                  <p class="mt-2 text-base font-semibold text-canvas-ink">
                    {{ currentStep.timeframe || '按规定时限办结' }}
                  </p>
                </div>
                <div class="rounded-2xl border border-canvas-border bg-canvas-base p-4">
                  <div class="flex items-center gap-2 text-sm font-bold text-forest-800">
                    <UserCheck class="h-4 w-4 text-forest-600" />
                    <span>责任岗位 / 部门</span>
                  </div>
                  <p class="mt-2 text-base font-semibold text-canvas-ink">
                    {{ currentStep.responsible || activeWorkflow.department }}
                  </p>
                </div>
              </div>
            </div>

            <div class="mt-5 flex items-center justify-between border-t border-canvas-border pt-4">
              <button
                type="button"
                :disabled="selectedStepIdx <= 0"
                class="touch-press rounded-xl border border-canvas-border bg-white px-6 py-3 text-base font-bold text-forest-800 disabled:opacity-40"
                @click="selectedStepIdx--"
              >
                ← 上一步
              </button>
              <span class="text-sm font-bold text-canvas-muted tabular-nums">
                步骤 {{ selectedStepIdx + 1 }} / {{ activeWorkflow.steps.length }}
              </span>
              <button
                type="button"
                :disabled="selectedStepIdx >= activeWorkflow.steps.length - 1"
                class="touch-press rounded-xl bg-forest-700 px-6 py-3 text-base font-bold text-white shadow disabled:opacity-40"
                @click="selectedStepIdx++"
              >
                下一步 →
              </button>
            </div>
          </div>
        </template>

        <div
          v-if="activeWorkflow.note"
          class="flex shrink-0 items-start gap-3 rounded-2xl border border-forest-200 bg-forest-50 px-5 py-3.5 text-sm text-forest-900"
        >
          <AlertCircle class="mt-0.5 h-5 w-5 shrink-0 text-forest-700" />
          <p class="leading-relaxed">
            <strong class="font-bold">工作提示：</strong>{{ activeWorkflow.note }}
          </p>
        </div>
      </div>
    </div>

    <!-- 视图 B：预案与制度文件库 -->
    <div v-else class="flex flex-1 flex-col gap-4 overflow-hidden">
      <!-- 分类筛选条 -->
      <div class="flex shrink-0 flex-wrap items-center gap-2 rounded-2xl border border-canvas-border bg-white px-5 py-3 shadow-sm">
        <button
          v-for="cat in docCategories"
          :key="cat"
          type="button"
          class="touch-press rounded-full px-5 py-2 text-sm font-bold"
          :class="
            selectedDocCategory === cat
              ? 'bg-forest-700 text-white shadow'
              : 'border border-canvas-border bg-canvas-base text-canvas-ink hover:border-forest-300'
          "
          @click="selectedDocCategory = cat"
        >
          {{ cat }}
        </button>
      </div>

      <!-- 文件卡片网格 -->
      <div class="flex-1 overflow-y-auto custom-scroll pr-1">
        <div
          v-if="filteredDocuments.length === 0"
          class="flex h-full items-center justify-center rounded-3xl border border-canvas-border bg-white text-xl text-canvas-muted"
        >
          暂无已上传的预案与制度文件，工作人员可在管理后台「预案与文件识别」中上传
        </div>

        <div v-else class="grid grid-cols-2 gap-4 pb-2 xl:grid-cols-3">
          <div
            v-for="doc in filteredDocuments"
            :key="doc.id"
            class="flex flex-col justify-between rounded-3xl border border-canvas-border bg-white p-6 shadow-kiosk"
          >
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="rounded-lg bg-forest-700 px-2.5 py-1 text-xs font-extrabold uppercase text-white">
                    {{ doc.fileType }}
                  </span>
                  <span class="rounded-full bg-forest-100 px-3 py-1 text-xs font-bold text-forest-800">
                    {{ doc.category }}
                  </span>
                </div>
                <span class="flex items-center gap-1 rounded-full bg-pine-100 px-3 py-1 text-xs font-extrabold text-pine-600">
                  <Sparkles class="h-3.5 w-3.5" />
                  已识别 {{ doc.recognizedCount }} 个流程节点
                </span>
              </div>

              <div class="mt-4 flex items-start gap-3">
                <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest-50 text-forest-700 border border-forest-200">
                  <FileText class="h-6 w-6" />
                </span>
                <div class="min-w-0">
                  <h3 class="text-xl font-extrabold leading-snug text-forest-900">
                    {{ doc.title }}
                  </h3>
                  <p class="mt-1 text-xs font-medium text-canvas-muted">
                    {{ doc.department }} · {{ doc.uploadedAt }} · {{ formatBytes(doc.sizeBytes) }}
                  </p>
                </div>
              </div>

              <!-- 识别出的核心流程预览标签 -->
              <div
                v-if="previewRecognizedLabels(doc).length > 0"
                class="mt-4 rounded-2xl border border-forest-100 bg-forest-50/70 p-3.5"
              >
                <div class="mb-2 text-xs font-bold text-forest-700">文件内自动识别的相关流程预览：</div>
                <div class="flex flex-wrap gap-1.5">
                  <span
                    v-for="lbl in previewRecognizedLabels(doc)"
                    :key="lbl"
                    class="rounded-lg border border-forest-200 bg-white px-2.5 py-1 text-xs font-semibold text-forest-900"
                  >
                    {{ lbl }}
                  </span>
                </div>
              </div>
            </div>

            <div class="mt-5 flex flex-wrap gap-2.5 border-t border-canvas-border pt-4">
              <button
                type="button"
                class="touch-press flex flex-1 items-center justify-center gap-2 rounded-2xl bg-forest-700 px-4 py-3.5 text-base font-bold text-white shadow"
                @click="emit('openDocument', doc.id)"
              >
                <BookOpen class="h-5 w-5" />
                <span>打开文件查看</span>
              </button>
              <button
                v-if="doc.linkedWorkflowId"
                type="button"
                class="touch-press flex items-center justify-center gap-1.5 rounded-2xl border-2 border-forest-600 bg-white px-4 py-3.5 text-sm font-bold text-forest-800"
                @click="selectWorkflow(doc.linkedWorkflowId!)"
              >
                <GitBranch class="h-4 w-4" />
                <span>流程图</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
