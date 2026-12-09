<script setup lang="ts">
import { ref } from 'vue'
import { Pencil, Plus, Save, Trash2, X } from 'lucide-vue-next'
import type { KioskContent, WorkflowItem } from '../../types/content'
import { saveWorkflows } from '../../api/client'
import { cloneData } from '../../utils/clone'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  updated: [data: KioskContent]
  notify: [msg: string, type?: 'success' | 'error']
}>()

const editing = ref<WorkflowItem | null>(null)
const isNew = ref(false)
const saving = ref(false)

function startCreate(mode: 'periodic' | 'steps') {
  isNew.value = true
  editing.value = {
    id: `wf-${Date.now()}`,
    title: '',
    shortTitle: '',
    mode,
    badge: mode === 'periodic' ? '分级周期制度' : '标准办事流程',
    icon: mode === 'periodic' ? 'calendar-check' : 'file-check',
    summary: '',
    department: '城东街道林业站',
    note: '',
    tiers:
      mode === 'periodic'
        ? [
            {
              id: `tier-${Date.now()}`,
              frequency: '每个月',
              level: '村级林长',
              accent: 'forest',
              lead: '林长办按月提醒 · 实地巡林记录',
              actions: ['按期发送提醒通知', '开展林区巡查', '如实记录提示台账'],
              archiveRequirement: '按月整理留存巡林台账。',
              responsible: '林长办 / 村级林长',
            },
          ]
        : [],
    steps:
      mode === 'steps'
        ? [
            {
              id: `step-${Date.now()}`,
              stepNumber: '01',
              title: '第一步：受理申请',
              summary: '简要说明这一步做什么',
              details: '详细说明办理条件和注意事项',
              materials: '所需材料清单',
              timeframe: '办理时限',
              responsible: '城东街道林业站',
            },
          ]
        : [],
  }
}

function startEdit(wf: WorkflowItem) {
  isNew.value = false
  editing.value = cloneData(wf)
}

function addTier() {
  if (!editing.value) return
  editing.value.tiers.push({
    id: `tier-${Date.now()}`,
    frequency: '每季度',
    level: '新增层级',
    accent: editing.value.tiers.length % 2 === 0 ? 'forest' : 'pine',
    lead: '周期提醒与归档说明',
    actions: ['第一步工作要点', '第二步工作要点'],
    archiveRequirement: '填写台账与归档要求',
    responsible: '责任部门与人员',
  })
}

function addStep() {
  if (!editing.value) return
  const num = String(editing.value.steps.length + 1).padStart(2, '0')
  editing.value.steps.push({
    id: `step-${Date.now()}`,
    stepNumber: num,
    title: '新步骤标题',
    summary: '',
    details: '',
    materials: '',
    timeframe: '',
    responsible: editing.value.department || '城东街道林业站',
  })
}

function updateTierActionsText(idx: number, raw: string) {
  if (!editing.value) return
  editing.value.tiers[idx].actions = raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

async function submitWorkflow() {
  if (!editing.value) return
  if (!editing.value.title.trim()) {
    emit('notify', '请填写流程名称', 'error')
    return
  }
  const item = cloneData(editing.value)
  item.shortTitle = item.shortTitle.trim() || item.title.trim().slice(0, 8)
  saving.value = true
  try {
    const list = cloneData(props.content.workflows)
    if (isNew.value) {
      list.push(item)
    } else {
      const idx = list.findIndex((w) => w.id === item.id)
      if (idx >= 0) list[idx] = item
      else list.push(item)
    }
    const next = await saveWorkflows(list)
    emit('updated', next)
    emit('notify', '林业工作流程已保存并同步到大屏！')
    editing.value = null
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '保存失败', 'error')
  } finally {
    saving.value = false
  }
}

async function deleteWorkflow(wf: WorkflowItem) {
  if (!window.confirm(`确定删除工作流程「${wf.title}」吗？`)) return
  try {
    const list = props.content.workflows.filter((w) => w.id !== wf.id)
    const next = await saveWorkflows(list)
    emit('updated', next)
    emit('notify', '已删除该流程')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '删除失败', 'error')
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-5 shadow-sm">
      <div>
        <h2 class="text-xl font-bold text-forest-900">林业工作基本流程管理</h2>
        <p class="mt-0.5 text-sm text-canvas-muted">
          支持维护「周期分级制度」（如林长巡林制度）与「阶梯分步办理流程」（如采伐申请、火情处置），随时增删改。
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-xl bg-forest-700 px-4 py-2.5 text-sm font-bold text-white shadow"
          @click="startCreate('steps')"
        >
          <Plus class="h-4 w-4" />
          <span>新增分步流程</span>
        </button>
        <button
          type="button"
          class="flex items-center gap-1.5 rounded-xl border border-forest-600 bg-forest-50 px-4 py-2.5 text-sm font-bold text-forest-800"
          @click="startCreate('periodic')"
        >
          <Plus class="h-4 w-4" />
          <span>新增周期分级制度</span>
        </button>
      </div>
    </div>

    <!-- 流程编辑器 -->
    <div v-if="editing" class="rounded-2xl border-2 border-forest-300 bg-white p-6 shadow-md">
      <div class="mb-4 flex items-center justify-between border-b border-canvas-border pb-3">
        <h3 class="text-lg font-bold text-forest-900">
          {{ isNew ? '新建流程' : `编辑流程：${editing.title}` }}
        </h3>
        <button type="button" class="text-canvas-muted" @click="editing = null">
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="mb-1 block text-sm font-bold">流程名称 *</label>
          <input
            v-model="editing.title"
            type="text"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-base"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-bold">牵头部门</label>
          <input
            v-model="editing.department"
            type="text"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-base"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-bold">状态标签（例如：核心制度 / 正式流程 / 占位模板）</label>
          <input
            v-model="editing.badge"
            type="text"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-base"
          />
        </div>
        <div>
          <label class="mb-1 block text-sm font-bold">首页短标题</label>
          <input
            v-model="editing.shortTitle"
            type="text"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-base"
          />
        </div>
        <div class="md:col-span-2">
          <label class="mb-1 block text-sm font-bold">流程简介</label>
          <textarea
            v-model="editing.summary"
            rows="2"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
        </div>
        <div class="md:col-span-2">
          <label class="mb-1 block text-sm font-bold">底部工作提示 / 注意事项</label>
          <textarea
            v-model="editing.note"
            rows="2"
            class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <!-- 周期分级节点编辑 -->
      <div v-if="editing.mode === 'periodic'" class="mt-6 space-y-4">
        <div class="flex items-center justify-between">
          <h4 class="text-base font-bold text-forest-900">周期层级卡片（例如：村级 / 乡级 / 市级）</h4>
          <button
            type="button"
            class="rounded-lg bg-forest-50 px-3 py-1.5 text-xs font-bold text-forest-700 border border-forest-300"
            @click="addTier"
          >
            + 添加层级
          </button>
        </div>

        <div
          v-for="(tier, idx) in editing.tiers"
          :key="tier.id"
          class="rounded-xl border border-canvas-border bg-canvas-base/60 p-4"
        >
          <div class="mb-3 flex items-center justify-between">
            <span class="text-sm font-bold text-forest-800">层级 {{ idx + 1 }}</span>
            <button
              type="button"
              class="text-xs font-bold text-red-600"
              @click="editing.tiers.splice(idx, 1)"
            >
              删除此层级
            </button>
          </div>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label class="text-xs font-bold text-canvas-muted">提醒/执行周期</label>
              <input v-model="tier.frequency" type="text" placeholder="每个月" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">对应层级/角色</label>
              <input v-model="tier.level" type="text" placeholder="村级林长" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">配色风格</label>
              <select v-model="tier.accent" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm">
                <option value="forest">深林绿</option>
                <option value="emerald">翠竹绿</option>
                <option value="pine">琥珀金</option>
              </select>
            </div>
            <div class="md:col-span-3">
              <label class="text-xs font-bold text-canvas-muted">简要导语</label>
              <input v-model="tier.lead" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div class="md:col-span-3">
              <label class="text-xs font-bold text-canvas-muted">核心工作要点（每行一条）</label>
              <textarea
                :value="tier.actions.join('\n')"
                rows="3"
                class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm"
                @input="updateTierActionsText(idx, ($event.target as HTMLTextAreaElement).value)"
              />
            </div>
            <div class="md:col-span-2">
              <label class="text-xs font-bold text-canvas-muted">台账与归档要求</label>
              <input v-model="tier.archiveRequirement" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">责任分工</label>
              <input v-model="tier.responsible" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
          </div>
        </div>
      </div>

      <!-- 阶梯步骤编辑 -->
      <div v-else class="mt-6 space-y-4">
        <div class="flex items-center justify-between">
          <h4 class="text-base font-bold text-forest-900">办理步骤列表</h4>
          <button
            type="button"
            class="rounded-lg bg-forest-50 px-3 py-1.5 text-xs font-bold text-forest-700 border border-forest-300"
            @click="addStep"
          >
            + 添加步骤
          </button>
        </div>

        <div
          v-for="(step, idx) in editing.steps"
          :key="step.id"
          class="rounded-xl border border-canvas-border bg-canvas-base/60 p-4"
        >
          <div class="mb-3 flex items-center justify-between">
            <span class="text-sm font-bold text-forest-800">步骤 {{ idx + 1 }}</span>
            <button
              type="button"
              class="text-xs font-bold text-red-600"
              @click="editing.steps.splice(idx, 1)"
            >
              删除步骤
            </button>
          </div>
          <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label class="text-xs font-bold text-canvas-muted">编号</label>
              <input v-model="step.stepNumber" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div class="md:col-span-2">
              <label class="text-xs font-bold text-canvas-muted">步骤标题</label>
              <input v-model="step.title" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div class="md:col-span-3">
              <label class="text-xs font-bold text-canvas-muted">步骤一句话概述</label>
              <input v-model="step.summary" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div class="md:col-span-3">
              <label class="text-xs font-bold text-canvas-muted">详细操作说明</label>
              <textarea v-model="step.details" rows="2" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">所需材料/台账</label>
              <input v-model="step.materials" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">办理/响应时限</label>
              <input v-model="step.timeframe" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label class="text-xs font-bold text-canvas-muted">责任岗位</label>
              <input v-model="step.responsible" type="text" class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm" />
            </div>
          </div>
        </div>
      </div>

      <div class="mt-6 flex justify-end gap-3 border-t border-canvas-border pt-4">
        <button
          type="button"
          class="rounded-xl border border-canvas-border px-5 py-2.5 text-sm font-bold text-canvas-muted"
          @click="editing = null"
        >
          取消
        </button>
        <button
          type="button"
          :disabled="saving"
          class="flex items-center gap-2 rounded-xl bg-forest-700 px-6 py-2.5 text-sm font-bold text-white shadow"
          @click="submitWorkflow"
        >
          <Save class="h-4 w-4" />
          <span>{{ saving ? '保存中...' : '保存并同步大屏' }}</span>
        </button>
      </div>
    </div>

    <!-- 流程列表 -->
    <div class="space-y-3">
      <div
        v-for="wf in content.workflows"
        :key="wf.id"
        class="flex flex-col justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="rounded-full px-2.5 py-0.5 text-xs font-bold"
              :class="wf.mode === 'periodic' ? 'bg-forest-700 text-white' : 'bg-forest-100 text-forest-800'"
            >
              {{ wf.mode === 'periodic' ? '周期分级机制' : '分步办理流程' }}
            </span>
            <span class="rounded bg-pine-100 px-2 py-0.5 text-xs font-bold text-pine-600">{{ wf.badge }}</span>
            <span class="text-xs text-canvas-muted">{{ wf.department }}</span>
          </div>
          <h3 class="mt-1.5 text-base font-bold text-forest-900">{{ wf.title }}</h3>
          <p class="mt-0.5 text-sm text-canvas-muted">{{ wf.summary }}</p>
        </div>

        <div class="flex shrink-0 gap-2">
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-forest-300 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-800"
            @click="startEdit(wf)"
          >
            <Pencil class="h-3.5 w-3.5" />
            <span>编辑流程</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
            @click="deleteWorkflow(wf)"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
