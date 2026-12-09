<script setup lang="ts">
import { ref, watch } from 'vue'
import { ImagePlus, Pencil, Plus, Save, Trash2, X } from 'lucide-vue-next'
import type { AchievementItem, AnnualChartData, KioskContent, KpiCard } from '../../types/content'
import { saveAchievements, saveKpisAndChart, uploadImage } from '../../api/client'
import { compressImageFile, formatBytes } from '../../utils/imageCompress'
import { cloneData } from '../../utils/clone'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  updated: [data: KioskContent]
  notify: [msg: string, type?: 'success' | 'error']
}>()

const kpisDraft = ref<KpiCard[]>(cloneData(props.content.kpis))
const chartDraft = ref<AnnualChartData>(cloneData(props.content.annualChart))
const savingMetrics = ref(false)

const editingAch = ref<AchievementItem | null>(null)
const isNewAch = ref(false)
const savingAch = ref(false)
const uploading = ref(false)
const uploadTip = ref('')

const achCategories = ['林长制履职', '造林绿化', '森林防灭火', '有害生物防治', '生态护林', '古树保护']

watch(
  () => props.content,
  (val) => {
    kpisDraft.value = cloneData(val.kpis)
    chartDraft.value = cloneData(val.annualChart)
  }
)

async function saveMetrics() {
  savingMetrics.value = true
  try {
    const next = await saveKpisAndChart(kpisDraft.value, chartDraft.value)
    emit('updated', next)
    emit('notify', '核心统计指标与季度图表已保存并同步大屏！')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '保存失败', 'error')
  } finally {
    savingMetrics.value = false
  }
}

function startCreateAch() {
  isNewAch.value = true
  uploadTip.value = ''
  editingAch.value = {
    id: `ach-${Date.now()}`,
    title: '',
    category: '林长制履职',
    year: String(new Date().getFullYear()),
    highlightMetric: '',
    summary: '',
    details: '',
    coverImage: '/seed-images/green-valley.svg',
    gallery: [],
    featured: true,
    order: props.content.achievements.length + 1,
  }
}

function startEditAch(item: AchievementItem) {
  isNewAch.value = false
  uploadTip.value = ''
  editingAch.value = cloneData(item)
}

async function handleAchImages(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files?.length || !editingAch.value) return
  uploading.value = true
  uploadTip.value = ''
  try {
    const logs: string[] = []
    for (const file of Array.from(input.files)) {
      const comp = await compressImageFile(file)
      const res = await uploadImage(comp.dataUrl, comp.filename)
      editingAch.value.gallery.push(res.url)
      if (!editingAch.value.coverImage || editingAch.value.coverImage.startsWith('/seed-images/')) {
        editingAch.value.coverImage = res.url
      }
      logs.push(`${file.name}（${formatBytes(comp.originalBytes)} → ${formatBytes(res.sizeBytes)}）`)
    }
    uploadTip.value = `已压缩上传：${logs.join('；')}`
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '上传失败', 'error')
  } finally {
    uploading.value = false
    input.value = ''
  }
}

async function submitAch() {
  if (!editingAch.value) return
  if (!editingAch.value.title.trim()) {
    emit('notify', '请填写成果标题', 'error')
    return
  }
  savingAch.value = true
  try {
    const list = cloneData(props.content.achievements)
    if (isNewAch.value) {
      list.unshift(cloneData(editingAch.value))
    } else {
      const idx = list.findIndex((x) => x.id === editingAch.value!.id)
      if (idx >= 0) list[idx] = cloneData(editingAch.value)
      else list.unshift(cloneData(editingAch.value))
    }
    const next = await saveAchievements(list)
    emit('updated', next)
    emit('notify', '工作成果已保存并更新到大屏！')
    editingAch.value = null
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '保存失败', 'error')
  } finally {
    savingAch.value = false
  }
}

async function deleteAch(item: AchievementItem) {
  if (!window.confirm(`确定删除工作成果「${item.title}」吗？`)) return
  try {
    const list = props.content.achievements.filter((x) => x.id !== item.id)
    const next = await saveAchievements(list)
    emit('updated', next)
    emit('notify', '已删除该项工作成果')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '删除失败', 'error')
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- 板块一：4大核心指标 + 年度季度图表 -->
    <div class="rounded-2xl border border-canvas-border bg-white p-6 shadow-sm">
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-canvas-border pb-4">
        <div>
          <h2 class="text-xl font-bold text-forest-900">首页核心指标与年度图表数字</h2>
          <p class="mt-0.5 text-sm text-canvas-muted">
            修改后将同步更新大屏首页 4 张数字卡片和「工作成果」页的季度统计柱图。
          </p>
        </div>
        <button
          type="button"
          :disabled="savingMetrics"
          class="flex items-center gap-2 rounded-xl bg-forest-700 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50"
          @click="saveMetrics"
        >
          <Save class="h-4 w-4" />
          <span>{{ savingMetrics ? '保存中...' : '保存指标与图表' }}</span>
        </button>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div
          v-for="(kpi, idx) in kpisDraft"
          :key="kpi.id"
          class="rounded-xl border border-canvas-border bg-canvas-base/60 p-4"
        >
          <div class="mb-2 text-xs font-bold text-forest-700">核心指标卡片 {{ idx + 1 }}</div>
          <div class="grid grid-cols-3 gap-2.5">
            <div class="col-span-3">
              <label class="text-xs font-semibold text-canvas-muted">指标名称</label>
              <input
                v-model="kpi.label"
                type="text"
                class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div class="col-span-2">
              <label class="text-xs font-semibold text-canvas-muted">展示数值</label>
              <input
                v-model="kpi.value"
                type="text"
                class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm font-bold"
              />
            </div>
            <div>
              <label class="text-xs font-semibold text-canvas-muted">单位</label>
              <input
                v-model="kpi.unit"
                type="text"
                class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div class="col-span-3">
              <label class="text-xs font-semibold text-canvas-muted">底部说明文字</label>
              <input
                v-model="kpi.trend"
                type="text"
                class="mt-1 w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- 季度柱图编辑 -->
      <div class="mt-5 rounded-xl border border-forest-100 bg-forest-50/50 p-4">
        <div class="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div class="text-sm font-bold text-forest-900">年度季度柱图数据</div>
          <input
            v-model="chartDraft.title"
            type="text"
            class="w-full rounded-lg border border-canvas-border bg-white px-3 py-1.5 text-sm sm:w-96"
            placeholder="图表标题"
          />
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="q in chartDraft.quarters"
            :key="q.label"
            class="rounded-xl border border-canvas-border bg-white p-3"
          >
            <div class="mb-2 text-sm font-bold text-forest-800">{{ q.label }}</div>
            <div class="space-y-2 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="text-canvas-muted">巡林次数</span>
                <input
                  v-model.number="q.patrols"
                  type="number"
                  min="0"
                  class="w-24 rounded-lg border border-canvas-border px-2 py-1 text-right font-bold"
                />
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-canvas-muted">办结率 (%)</span>
                <input
                  v-model.number="q.completionRate"
                  type="number"
                  min="0"
                  max="100"
                  class="w-24 rounded-lg border border-canvas-border px-2 py-1 text-right font-bold"
                />
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-canvas-muted">绿化抚育(亩)</span>
                <input
                  v-model.number="q.greenArea"
                  type="number"
                  min="0"
                  class="w-24 rounded-lg border border-canvas-border px-2 py-1 text-right font-bold"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 板块二：工作成果图文案例管理 -->
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-5 shadow-sm">
        <div>
          <h2 class="text-xl font-bold text-forest-900">工作成果图文案例</h2>
          <p class="mt-0.5 text-sm text-canvas-muted">展示重点生态工程、护林成效和表彰亮点。</p>
        </div>
        <button
          type="button"
          class="flex items-center gap-2 rounded-xl bg-forest-700 px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-forest-800"
          @click="startCreateAch"
        >
          <Plus class="h-4 w-4" />
          <span>新增成果案例</span>
        </button>
      </div>

      <!-- 编辑成果表单 -->
      <div v-if="editingAch" class="rounded-2xl border-2 border-forest-300 bg-white p-6 shadow-md">
        <div class="mb-4 flex items-center justify-between border-b border-canvas-border pb-3">
          <h3 class="text-lg font-bold text-forest-900">
            {{ isNewAch ? '新增工作成果' : '编辑工作成果' }}
          </h3>
          <button type="button" class="text-canvas-muted" @click="editingAch = null">
            <X class="h-5 w-5" />
          </button>
        </div>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div class="md:col-span-2">
            <label class="mb-1 block text-sm font-bold">成果标题 *</label>
            <input
              v-model="editingAch.title"
              type="text"
              class="w-full rounded-xl border border-canvas-border px-4 py-2.5 text-base"
            />
          </div>
          <div>
            <label class="mb-1 block text-sm font-bold">所属分类</label>
            <select
              v-model="editingAch.category"
              class="w-full rounded-xl border border-canvas-border bg-white px-4 py-2.5 text-base"
            >
              <option v-for="c in achCategories" :key="c" :value="c">{{ c }}</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="mb-1 block text-sm font-bold">年份</label>
              <input
                v-model="editingAch.year"
                type="text"
                class="w-full rounded-xl border border-canvas-border px-3 py-2.5 text-base"
              />
            </div>
            <div>
              <label class="mb-1 block text-sm font-bold">亮点数字标签</label>
              <input
                v-model="editingAch.highlightMetric"
                type="text"
                placeholder="例如：新增 630 亩"
                class="w-full rounded-xl border border-canvas-border px-3 py-2.5 text-base"
              />
            </div>
          </div>
          <div class="md:col-span-2">
            <label class="mb-1 block text-sm font-bold">成果摘要</label>
            <textarea
              v-model="editingAch.summary"
              rows="2"
              class="w-full rounded-xl border border-canvas-border px-4 py-2 text-base"
            />
          </div>
          <div class="md:col-span-2">
            <label class="mb-1 block text-sm font-bold">成果详细介绍</label>
            <textarea
              v-model="editingAch.details"
              rows="5"
              class="w-full rounded-xl border border-canvas-border px-4 py-2 text-base"
            />
          </div>
          <div class="md:col-span-2">
            <div class="mb-2 flex items-center justify-between">
              <label class="text-sm font-bold">成果现场配图</label>
              <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-forest-600 bg-forest-50 px-4 py-2 text-xs font-bold text-forest-700">
                <ImagePlus class="h-4 w-4" />
                <span>{{ uploading ? '上传压缩中...' : '上传照片' }}</span>
                <input type="file" accept="image/*" multiple class="hidden" @change="handleAchImages" />
              </label>
            </div>
            <p v-if="uploadTip" class="mb-2 text-xs text-forest-700">{{ uploadTip }}</p>
            <div v-if="editingAch.gallery.length > 0" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div
                v-for="(img, idx) in editingAch.gallery"
                :key="img + idx"
                class="overflow-hidden rounded-xl border-2"
                :class="editingAch.coverImage === img ? 'border-forest-600' : 'border-canvas-border'"
              >
                <img :src="img" alt="成果图" class="h-24 w-full object-cover" />
                <div class="flex justify-between bg-white px-2 py-1 text-xs">
                  <button
                    type="button"
                    class="font-bold text-forest-700"
                    @click="editingAch.coverImage = img"
                  >
                    {{ editingAch.coverImage === img ? '★ 封面' : '设封面' }}
                  </button>
                  <button
                    type="button"
                    class="text-red-600"
                    @click="editingAch.gallery.splice(idx, 1)"
                  >
                    移除
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-5 flex justify-end gap-3 border-t border-canvas-border pt-4">
          <button
            type="button"
            class="rounded-xl border border-canvas-border px-5 py-2 text-sm font-bold text-canvas-muted"
            @click="editingAch = null"
          >
            取消
          </button>
          <button
            type="button"
            :disabled="savingAch"
            class="rounded-xl bg-forest-700 px-6 py-2 text-sm font-bold text-white"
            @click="submitAch"
          >
            {{ savingAch ? '保存中...' : '保存成果' }}
          </button>
        </div>
      </div>

      <!-- 成果列表 -->
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div
          v-for="item in content.achievements"
          :key="item.id"
          class="flex items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-4 shadow-sm"
        >
          <div class="flex min-w-0 items-center gap-3">
            <img
              :src="item.coverImage || '/seed-images/green-valley.svg'"
              alt="封面"
              class="h-16 w-24 shrink-0 rounded-xl object-cover"
            />
            <div class="min-w-0">
              <div class="flex items-center gap-2 text-xs">
                <span class="rounded bg-forest-100 px-2 py-0.5 font-bold text-forest-700">{{ item.category }}</span>
                <span class="font-bold text-pine-600">{{ item.highlightMetric }}</span>
              </div>
              <h4 class="mt-1 truncate text-sm font-bold text-forest-900">{{ item.title }}</h4>
            </div>
          </div>
          <div class="flex shrink-0 gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-forest-300 bg-forest-50 p-2 text-forest-800"
              title="编辑"
              @click="startEditAch(item)"
            >
              <Pencil class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="rounded-lg border border-red-200 bg-red-50 p-2 text-red-700"
              title="删除"
              @click="deleteAch(item)"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
