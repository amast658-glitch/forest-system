<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Calendar, ChevronLeft, ChevronRight, Expand, Newspaper, Pin, Type, User, X } from 'lucide-vue-next'
import type { KioskContent, UpdateItem } from '../../types/content'

const props = defineProps<{
  content: KioskContent
  initialOpenUpdate?: UpdateItem | null
}>()

const emit = defineEmits<{
  zoomImages: [images: string[], index: number]
  consumedInitial: []
}>()

const selectedCategory = ref('全部动态')
const currentPage = ref(1)
const pageSize = 6
const readingItem = ref<UpdateItem | null>(null)
const fontScale = ref<'normal' | 'large' | 'xlarge'>('large')

const categories = computed(() => {
  const set = new Set<string>(['全部动态'])
  for (const u of props.content.updates) {
    if (u.category) set.add(u.category)
  }
  return Array.from(set)
})

const sortedUpdates = computed(() => {
  const list = [...props.content.updates].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    return b.date.localeCompare(a.date)
  })
  if (selectedCategory.value === '全部动态') return list
  return list.filter((u) => u.category === selectedCategory.value)
})

const totalPages = computed(() => Math.max(1, Math.ceil(sortedUpdates.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (currentPage.value - 1) * pageSize
  return sortedUpdates.value.slice(start, start + pageSize)
})

watch(selectedCategory, () => {
  currentPage.value = 1
})

watch(
  () => props.initialOpenUpdate,
  (val) => {
    if (val) {
      readingItem.value = val
      emit('consumedInitial')
    }
  },
  { immediate: true }
)

const readingBodyClass = computed(() => {
  if (fontScale.value === 'xlarge') return 'text-2xl leading-loose'
  if (fontScale.value === 'large') return 'text-xl leading-relaxed'
  return 'text-lg leading-relaxed'
})

function getReadingImages(item: UpdateItem): string[] {
  if (item.images && item.images.length > 0) return item.images
  if (item.coverImage) return [item.coverImage]
  return []
}
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-hidden">
    <!-- 顶部筛选条 -->
    <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white px-6 py-4 shadow-kiosk">
      <div class="flex items-center gap-3">
        <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-600 text-white shadow-sm">
          <Newspaper class="h-6 w-6" />
        </span>
        <div>
          <h2 class="text-2xl font-bold text-forest-900">最新工作动态</h2>
          <p class="text-sm text-canvas-muted">点击任意动态卡片进入大字阅读模式，支持字号调节与图片放大</p>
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

    <!-- 卡片网格区域 -->
    <div class="flex-1 overflow-y-auto custom-scroll pr-1">
      <div v-if="pageItems.length === 0" class="flex h-full items-center justify-center rounded-3xl border border-canvas-border bg-white text-xl text-canvas-muted">
        当前分类暂无工作动态，工作人员可在管理后台快速发布
      </div>

      <div v-else class="grid grid-cols-2 gap-4 xl:grid-cols-3">
        <button
          v-for="item in pageItems"
          :key="item.id"
          type="button"
          class="touch-press flex flex-col overflow-hidden rounded-3xl border bg-white text-left shadow-kiosk hover:border-forest-400"
          :class="item.pinned ? 'border-pine-300 ring-1 ring-pine-200' : 'border-canvas-border'"
          @click="readingItem = item"
        >
          <div class="relative h-44 w-full overflow-hidden bg-forest-50">
            <img
              :src="item.coverImage || '/seed-images/patrol-trail.svg'"
              :alt="item.title"
              class="h-full w-full object-cover"
            />
            <div class="absolute left-3.5 top-3.5 flex items-center gap-2">
              <span
                v-if="item.pinned"
                class="flex items-center gap-1 rounded-full bg-pine-500 px-3 py-1 text-xs font-bold text-white shadow"
              >
                <Pin class="h-3.5 w-3.5" />
                置顶动态
              </span>
              <span class="rounded-full bg-forest-800/90 px-3 py-1 text-xs font-bold text-white">
                {{ item.category }}
              </span>
            </div>
          </div>

          <div class="flex flex-1 flex-col justify-between p-5">
            <div>
              <h3 class="line-clamp-2 text-lg font-bold leading-snug text-forest-900">
                {{ item.title }}
              </h3>
              <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-canvas-muted">
                {{ item.summary }}
              </p>
            </div>

            <div class="mt-4 flex items-center justify-between border-t border-canvas-border pt-3 text-xs font-semibold text-canvas-muted">
              <span class="flex items-center gap-1.5">
                <User class="h-4 w-4 text-forest-600" />
                {{ item.author }}
              </span>
              <span class="flex items-center gap-1.5 tabular-nums">
                <Calendar class="h-4 w-4 text-forest-600" />
                {{ item.date }}
              </span>
            </div>
          </div>
        </button>
      </div>
    </div>

    <!-- 触屏友好分页控制条 -->
    <div
      v-if="totalPages > 1"
      class="flex shrink-0 items-center justify-center gap-4 rounded-2xl border border-canvas-border bg-white px-6 py-3 shadow-sm"
    >
      <button
        type="button"
        :disabled="currentPage <= 1"
        class="touch-press flex items-center gap-1.5 rounded-xl border border-canvas-border px-6 py-2.5 text-base font-bold text-forest-800 disabled:opacity-40"
        @click="currentPage--"
      >
        <ChevronLeft class="h-5 w-5" />
        <span>上一页</span>
      </button>
      <span class="px-4 text-base font-bold text-canvas-ink tabular-nums">
        第 {{ currentPage }} / {{ totalPages }} 页（共 {{ sortedUpdates.length }} 条）
      </span>
      <button
        type="button"
        :disabled="currentPage >= totalPages"
        class="touch-press flex items-center gap-1.5 rounded-xl border border-canvas-border px-6 py-2.5 text-base font-bold text-forest-800 disabled:opacity-40"
        @click="currentPage++"
      >
        <span>下一页</span>
        <ChevronRight class="h-5 w-5" />
      </button>
    </div>

    <!-- 大字适老化阅读详情弹窗 -->
    <Transition name="modal-fade">
      <div
        v-if="readingItem"
        class="fixed inset-0 z-40 flex items-center justify-center bg-forest-900/70 p-6"
        @click.self="readingItem = null"
      >
        <div class="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-canvas-border bg-white shadow-2xl">
          <!-- 头部元信息 + 字号调节 -->
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-canvas-border bg-forest-50 px-7 py-4">
            <div class="flex items-center gap-2.5">
              <span class="rounded-full bg-forest-700 px-3.5 py-1 text-sm font-bold text-white">
                {{ readingItem.category }}
              </span>
              <span class="text-sm font-semibold text-canvas-muted">{{ readingItem.author }}</span>
              <span class="text-sm text-canvas-muted">·</span>
              <span class="text-sm font-semibold text-canvas-muted tabular-nums">{{ readingItem.date }}</span>
            </div>

            <div class="flex items-center gap-3">
              <div class="flex items-center gap-1 rounded-full border border-canvas-border bg-white p-1">
                <span class="flex items-center gap-1 pl-2.5 pr-1 text-xs font-bold text-canvas-muted">
                  <Type class="h-4 w-4" />字号
                </span>
                <button
                  type="button"
                  class="rounded-full px-3.5 py-1.5 text-sm font-bold"
                  :class="fontScale === 'normal' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
                  @click="fontScale = 'normal'"
                >
                  标准
                </button>
                <button
                  type="button"
                  class="rounded-full px-3.5 py-1.5 text-sm font-bold"
                  :class="fontScale === 'large' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
                  @click="fontScale = 'large'"
                >
                  大字
                </button>
                <button
                  type="button"
                  class="rounded-full px-3.5 py-1.5 text-sm font-bold"
                  :class="fontScale === 'xlarge' ? 'bg-forest-700 text-white' : 'text-canvas-ink'"
                  @click="fontScale = 'xlarge'"
                >
                  特大
                </button>
              </div>
              <button
                type="button"
                aria-label="关闭动态阅读"
                class="touch-press flex h-12 w-12 items-center justify-center rounded-full border border-canvas-border bg-white text-canvas-ink"
                @click="readingItem = null"
              >
                <X class="h-6 w-6" />
              </button>
            </div>
          </div>

          <!-- 正文与配图 -->
          <div class="flex-1 overflow-y-auto custom-scroll px-9 py-7">
            <h2 class="text-3xl font-extrabold leading-snug text-forest-900">
              {{ readingItem.title }}
            </h2>

            <div
              v-if="getReadingImages(readingItem).length > 0"
              class="mt-6 grid gap-4"
              :class="getReadingImages(readingItem).length === 1 ? 'grid-cols-1' : 'grid-cols-2'"
            >
              <button
                v-for="(img, idx) in getReadingImages(readingItem)"
                :key="img + idx"
                type="button"
                class="touch-press relative overflow-hidden rounded-2xl border border-canvas-border bg-canvas-base"
                @click="emit('zoomImages', getReadingImages(readingItem), idx)"
              >
                <img :src="img" alt="动态配图" class="h-64 w-full object-cover" />
                <span class="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-forest-900/85 px-3.5 py-1 text-xs font-bold text-white">
                  <Expand class="h-3.5 w-3.5" />
                  轻触放大
                </span>
              </button>
            </div>

            <div class="mt-6 whitespace-pre-line text-canvas-ink" :class="readingBodyClass">
              {{ readingItem.content }}
            </div>
          </div>

          <div class="flex items-center justify-end border-t border-canvas-border bg-canvas-base px-7 py-4">
            <button
              type="button"
              class="touch-press rounded-2xl bg-forest-700 px-8 py-3.5 text-lg font-bold text-white shadow"
              @click="readingItem = null"
            >
              关闭阅读，返回动态列表
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
