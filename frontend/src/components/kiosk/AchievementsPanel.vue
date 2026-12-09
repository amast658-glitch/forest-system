<script setup lang="ts">
import { computed, ref } from 'vue'
import { Award, BarChart3, CheckCircle2, Expand, Sparkles, X } from 'lucide-vue-next'
import type { AchievementItem, KioskContent } from '../../types/content'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  zoomImages: [images: string[], index: number]
}>()

const selectedCategory = ref('全部成果')
const activeQuarterIdx = ref(0)
const activeItem = ref<AchievementItem | null>(null)
const detailImageIdx = ref(0)

const categories = computed(() => {
  const set = new Set<string>(['全部成果'])
  for (const item of props.content.achievements) {
    if (item.category) set.add(item.category)
  }
  return Array.from(set)
})

const filteredAchievements = computed(() => {
  const sorted = [...props.content.achievements].sort((a, b) => (a.order || 99) - (b.order || 99))
  if (selectedCategory.value === '全部成果') return sorted
  return sorted.filter((i) => i.category === selectedCategory.value)
})

const quarters = computed(() => props.content.annualChart?.quarters || [])

const maxPatrols = computed(() => {
  const max = Math.max(...quarters.value.map((q) => q.patrols || 0), 10)
  return Math.ceil(max / 20) * 20
})

const selectedQuarter = computed(() => quarters.value[activeQuarterIdx.value] || quarters.value[0])

const totalPatrols = computed(() => quarters.value.reduce((sum, q) => sum + (Number(q.patrols) || 0), 0))
const totalGreenArea = computed(() => quarters.value.reduce((sum, q) => sum + (Number(q.greenArea) || 0), 0))
const avgRate = computed(() => {
  if (quarters.value.length === 0) return 0
  const sum = quarters.value.reduce((s, q) => s + (Number(q.completionRate) || 0), 0)
  return (sum / quarters.value.length).toFixed(1)
})

const detailImages = computed(() => {
  if (!activeItem.value) return []
  const list = activeItem.value.gallery?.length
    ? activeItem.value.gallery
    : activeItem.value.coverImage
      ? [activeItem.value.coverImage]
      : []
  return list
})

function openDetail(item: AchievementItem) {
  activeItem.value = item
  detailImageIdx.value = 0
}
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-y-auto custom-scroll pr-1">
    <!-- 顶部栏：成果标题 + 触控分类筛选 -->
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white px-6 py-4 shadow-kiosk">
      <div class="flex items-center gap-3">
        <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-600 text-white shadow-sm">
          <Award class="h-6 w-6" />
        </span>
        <div>
          <h2 class="text-2xl font-bold text-forest-900">林业工作成果展示</h2>
          <p class="text-sm text-canvas-muted">点击成果卡片查看图文详情，轻触季度柱图查看分季履职成效</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="cat in categories"
          :key="cat"
          type="button"
          class="touch-press rounded-full px-5 py-2.5 text-base font-bold"
          :class="
            selectedCategory === cat
              ? 'bg-forest-700 text-white shadow'
              : 'border border-canvas-border bg-canvas-base text-canvas-ink hover:border-forest-300'
          "
          @click="selectedCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
    </div>

    <!-- 年度数据可视化图表卡（纯 SVG 零重库依赖，4K/HD4600 极速渲染） -->
    <div
      v-if="quarters.length > 0"
      class="grid shrink-0 grid-cols-12 gap-4 rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk"
    >
      <div class="col-span-8 flex flex-col justify-between">
        <div class="mb-2 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <BarChart3 class="h-5 w-5 text-forest-600" />
            <h3 class="text-lg font-bold text-forest-900">{{ content.annualChart.title }}</h3>
          </div>
          <div class="flex items-center gap-4 text-xs font-semibold text-canvas-muted">
            <span class="flex items-center gap-1.5">
              <span class="h-3 w-3 rounded bg-forest-600" />
              巡林次数（{{ content.annualChart.unitLeft }}）
            </span>
            <span class="flex items-center gap-1.5">
              <span class="h-3 w-3 rounded-full bg-pine-500" />
              办结率（{{ content.annualChart.unitRight }}）
            </span>
          </div>
        </div>

        <!-- 轻量交互柱图 -->
        <div class="grid grid-cols-4 gap-4 pt-2">
          <button
            v-for="(q, idx) in quarters"
            :key="q.label"
            type="button"
            class="touch-press flex flex-col items-center rounded-2xl border p-3 transition-colors"
            :class="
              idx === activeQuarterIdx
                ? 'border-forest-500 bg-forest-50/90 shadow-sm'
                : 'border-canvas-border bg-canvas-base/40 hover:border-forest-300'
            "
            @click="activeQuarterIdx = idx"
          >
            <div class="flex w-full items-center justify-between text-xs font-bold">
              <span class="text-forest-800">{{ q.label }}</span>
              <span class="rounded-full bg-pine-100 px-2 py-0.5 text-pine-600 tabular-nums">
                {{ q.completionRate }}%
              </span>
            </div>
            <div class="mt-2 flex h-24 w-full items-end justify-center gap-3 px-2">
              <div class="flex h-full flex-col items-center justify-end">
                <span class="mb-1 text-sm font-extrabold text-forest-700 tabular-nums">{{ q.patrols }}</span>
                <div
                  class="w-12 rounded-t-xl transition-all duration-300"
                  :class="idx === activeQuarterIdx ? 'bg-forest-600' : 'bg-forest-400'"
                  :style="{ height: `${Math.max(18, Math.round((q.patrols / maxPatrols) * 76))}px` }"
                />
              </div>
            </div>
            <div class="mt-2 text-xs text-canvas-muted">
              绿化/抚育 <strong class="text-forest-800 tabular-nums">{{ q.greenArea }}</strong> 亩
            </div>
          </button>
        </div>
      </div>

      <!-- 右侧：选中季度摘要 + 年度累计 -->
      <div class="col-span-4 flex flex-col justify-between rounded-2xl border border-forest-100 bg-forest-50/70 p-5">
        <div>
          <div class="flex items-center justify-between">
            <span class="rounded-full bg-forest-700 px-3 py-1 text-xs font-bold text-white">
              {{ selectedQuarter?.label }} 详情
            </span>
            <span class="text-xs font-semibold text-forest-700">年度汇总统计</span>
          </div>
          <div class="mt-4 grid grid-cols-2 gap-3">
            <div class="rounded-xl bg-white p-3.5 shadow-sm">
              <div class="text-xs font-medium text-canvas-muted">季度巡林次数</div>
              <div class="mt-1 text-2xl font-extrabold text-forest-700 tabular-nums">
                {{ selectedQuarter?.patrols }} <span class="text-sm font-semibold">次</span>
              </div>
            </div>
            <div class="rounded-xl bg-white p-3.5 shadow-sm">
              <div class="text-xs font-medium text-canvas-muted">整改办结率</div>
              <div class="mt-1 text-2xl font-extrabold text-pine-600 tabular-nums">
                {{ selectedQuarter?.completionRate }}<span class="text-sm font-semibold">%</span>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-3 flex items-center justify-between rounded-xl border border-forest-200 bg-white px-4 py-3 text-sm">
          <div>
            <div class="text-xs text-canvas-muted">全年累计巡林</div>
            <div class="text-lg font-extrabold text-forest-800 tabular-nums">{{ totalPatrols }} 次</div>
          </div>
          <div class="h-8 w-px bg-canvas-border" />
          <div>
            <div class="text-xs text-canvas-muted">全年造林抚育</div>
            <div class="text-lg font-extrabold text-forest-800 tabular-nums">{{ totalGreenArea }} 亩</div>
          </div>
          <div class="h-8 w-px bg-canvas-border" />
          <div>
            <div class="text-xs text-canvas-muted">平均办结率</div>
            <div class="text-lg font-extrabold text-pine-600 tabular-nums">{{ avgRate }}%</div>
          </div>
        </div>
      </div>
    </div>

    <!-- 成果图文画廊卡片列表 -->
    <div class="grid grid-cols-2 gap-4 pb-2 xl:grid-cols-3">
      <button
        v-for="item in filteredAchievements"
        :key="item.id"
        type="button"
        class="touch-press flex flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white text-left shadow-kiosk hover:border-forest-400"
        @click="openDetail(item)"
      >
        <div class="relative h-44 w-full overflow-hidden bg-forest-50">
          <img
            :src="item.coverImage || '/seed-images/forest-canopy.svg'"
            :alt="item.title"
            class="h-full w-full object-cover"
          />
          <span class="absolute left-3.5 top-3.5 rounded-full bg-forest-800/90 px-3 py-1 text-xs font-bold text-white">
            {{ item.category }} · {{ item.year }}
          </span>
          <span
            v-if="item.highlightMetric"
            class="absolute bottom-3 right-3 rounded-xl bg-pine-500 px-3.5 py-1.5 text-sm font-extrabold text-white shadow"
          >
            {{ item.highlightMetric }}
          </span>
        </div>

        <div class="flex flex-1 flex-col justify-between p-5">
          <div>
            <h3 class="text-lg font-bold leading-snug text-forest-900">
              {{ item.title }}
            </h3>
            <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-canvas-muted">
              {{ item.summary }}
            </p>
          </div>
          <div class="mt-4 flex items-center justify-between border-t border-canvas-border pt-3 text-sm font-bold text-forest-700">
            <span class="flex items-center gap-1.5">
              <Sparkles class="h-4 w-4 text-pine-500" />
              点击查看完整成果报告
            </span>
            <span class="rounded-full bg-forest-50 px-3 py-1 text-xs">详情 →</span>
          </div>
        </div>
      </button>
    </div>

    <!-- 成果详情弹窗 -->
    <Transition name="modal-fade">
      <div
        v-if="activeItem"
        class="fixed inset-0 z-40 flex items-center justify-center bg-forest-900/70 p-6"
        @click.self="activeItem = null"
      >
        <div class="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white shadow-2xl">
          <div class="flex items-center justify-between border-b border-canvas-border bg-forest-50 px-7 py-5">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="rounded-full bg-forest-700 px-3.5 py-1 text-sm font-bold text-white">
                {{ activeItem.category }}
              </span>
              <span class="rounded-full bg-white px-3.5 py-1 text-sm font-bold text-canvas-muted border border-canvas-border">
                {{ activeItem.year }} 年度
              </span>
              <span
                v-if="activeItem.highlightMetric"
                class="rounded-full bg-pine-500 px-4 py-1 text-sm font-extrabold text-white"
              >
                核心成效：{{ activeItem.highlightMetric }}
              </span>
            </div>
            <button
              type="button"
              aria-label="关闭成果详情"
              class="touch-press flex h-12 w-12 items-center justify-center rounded-full border border-canvas-border bg-white text-canvas-ink"
              @click="activeItem = null"
            >
              <X class="h-6 w-6" />
            </button>
          </div>

          <div class="grid flex-1 grid-cols-12 gap-6 overflow-y-auto custom-scroll p-7">
            <div class="col-span-6 flex flex-col gap-3">
              <div
                class="group relative overflow-hidden rounded-2xl border border-canvas-border bg-canvas-base"
                @click="detailImages.length && emit('zoomImages', detailImages, detailImageIdx)"
              >
                <img
                  :src="detailImages[detailImageIdx] || '/seed-images/forest-canopy.svg'"
                  :alt="activeItem.title"
                  class="h-72 w-full object-cover"
                />
                <span class="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-forest-900/85 px-4 py-1.5 text-sm font-semibold text-white">
                  <Expand class="h-4 w-4" />
                  轻触放大图片
                </span>
              </div>

              <div v-if="detailImages.length > 1" class="flex gap-2.5 overflow-x-auto pb-1">
                <button
                  v-for="(img, idx) in detailImages"
                  :key="img + idx"
                  type="button"
                  class="h-20 w-28 shrink-0 overflow-hidden rounded-xl border-2"
                  :class="idx === detailImageIdx ? 'border-forest-600' : 'border-transparent opacity-70'"
                  @click="detailImageIdx = idx"
                >
                  <img :src="img" alt="缩略图" class="h-full w-full object-cover" />
                </button>
              </div>
            </div>

            <div class="col-span-6 flex flex-col justify-between">
              <div>
                <h3 class="text-2xl font-bold leading-snug text-forest-900">
                  {{ activeItem.title }}
                </h3>
                <div class="mt-4 rounded-2xl border border-forest-100 bg-forest-50/70 p-4 text-base font-semibold leading-relaxed text-forest-900">
                  <div class="mb-1 flex items-center gap-2 text-sm text-forest-700">
                    <CheckCircle2 class="h-4 w-4" />
                    <span>成效摘要</span>
                  </div>
                  {{ activeItem.summary }}
                </div>
                <div class="mt-4 space-y-3 whitespace-pre-line text-lg leading-relaxed text-canvas-ink">
                  {{ activeItem.details }}
                </div>
              </div>
            </div>
          </div>

          <div class="flex items-center justify-end border-t border-canvas-border bg-canvas-base px-7 py-4">
            <button
              type="button"
              class="touch-press rounded-2xl bg-forest-700 px-8 py-3.5 text-lg font-bold text-white shadow"
              @click="activeItem = null"
            >
              返回成果列表
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
