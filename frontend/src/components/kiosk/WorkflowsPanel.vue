<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  Archive,
  ArrowRight,
  BellRing,
  Bug,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck2,
  Flame,
  Footprints,
  GitBranch,
  Layers,
  UserCheck,
} from 'lucide-vue-next'
import type { KioskContent, WorkflowItem } from '../../types/content'

const props = defineProps<{
  content: KioskContent
  initialWorkflowId?: string | null
}>()

const emit = defineEmits<{
  consumedInitial: []
}>()

const activeWorkflowId = ref<string>(props.content.workflows[0]?.id || '')
const selectedTierIdx = ref(0)
const selectedStepIdx = ref(0)

watch(
  () => props.initialWorkflowId,
  (id) => {
    if (id && props.content.workflows.some((w) => w.id === id)) {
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
</script>

<template>
  <div class="grid h-full grid-cols-12 gap-4 overflow-hidden">
    <!-- 左侧：大屏触控流程目录 -->
    <div class="col-span-4 flex flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk xl:col-span-3">
      <div class="mb-4 flex items-center gap-3 border-b border-canvas-border pb-4">
        <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-600 text-white">
          <GitBranch class="h-6 w-6" />
        </span>
        <div>
          <h2 class="text-xl font-bold text-forest-900">林业工作流程</h2>
          <p class="text-xs text-canvas-muted">轻触切换不同制度与办事指引</p>
        </div>
      </div>

      <div class="flex-1 space-y-3 overflow-y-auto custom-scroll pr-1">
        <button
          v-for="wf in content.workflows"
          :key="wf.id"
          type="button"
          class="touch-press flex w-full items-start gap-3.5 rounded-2xl border-2 p-4 text-left"
          :class="
            activeWorkflow?.id === wf.id
              ? 'border-forest-600 bg-forest-50 shadow-sm'
              : 'border-canvas-border bg-canvas-base/50 hover:border-forest-300'
          "
          @click="selectWorkflow(wf.id)"
        >
          <span
            class="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            :class="
              activeWorkflow?.id === wf.id
                ? 'bg-forest-700 text-white'
                : 'bg-white text-forest-700 border border-canvas-border'
            "
          >
            <component :is="getWorkflowIcon(wf.icon)" class="h-5 w-5" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-base font-bold text-forest-900">{{ wf.title }}</span>
            </div>
            <div class="mt-1.5 flex items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-bold"
                :class="
                  wf.mode === 'periodic'
                    ? 'bg-pine-100 text-pine-600'
                    : 'bg-white text-canvas-muted border border-canvas-border'
                "
              >
                {{ wf.badge || (wf.mode === 'periodic' ? '分级周期机制' : '阶梯办事流程') }}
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
          <div class="flex items-center gap-3">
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
          <span class="rounded-xl border border-forest-200 bg-forest-50 px-4 py-1.5 text-sm font-bold text-forest-800">
            牵头单位：{{ activeWorkflow.department }}
          </span>
        </div>
        <p class="mt-2.5 text-base leading-relaxed text-canvas-muted">
          {{ activeWorkflow.summary }}
        </p>
      </div>

      <!-- 模式 1：周期分级流程视图（如「林长巡林制度」） -->
      <template v-if="activeWorkflow.mode === 'periodic'">
        <!-- 闭环总览图条 -->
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

        <!-- 三级周期对比交互卡片 -->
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

        <!-- 当前选中层级的台账与归档详卡 -->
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
        <!-- 横向步骤条 -->
        <div class="grid shrink-0 grid-cols-4 gap-3">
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
              <CheckCircle2
                v-if="idx < selectedStepIdx"
                class="h-5 w-5 text-forest-500"
              />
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

        <!-- 当前步骤详细信息卡 -->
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

            <div class="mt-5 rounded-2xl border border-forest-100 bg-forest-50/60 p-5 text-lg leading-relaxed text-canvas-ink">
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

      <!-- 底部温馨提示 -->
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
</template>
