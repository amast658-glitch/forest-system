<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Hand, ShieldCheck } from 'lucide-vue-next'
import type { KioskContent } from '../../types/content'
import StationEmblem from './StationEmblem.vue'

const props = defineProps<{
  content: KioskContent
  clockText: string
  dateText: string
}>()

const emit = defineEmits<{
  wake: []
}>()

const slideIndex = ref(0)
let timer: number | null = null

const currentBanner = computed(() => {
  const list = props.content.heroBanners
  if (!list || list.length === 0) {
    return {
      id: 'default',
      title: props.content.site.stationName,
      subtitle: props.content.site.slogan,
      tag: '生态护林',
      image: '/seed-images/forest-canopy.svg',
    }
  }
  return list[slideIndex.value % list.length]
})

onMounted(() => {
  timer = window.setInterval(() => {
    if (props.content.heroBanners.length > 1) {
      slideIndex.value = (slideIndex.value + 1) % props.content.heroBanners.length
    }
  }, 7000)
})

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <div
    class="fixed inset-0 z-40 flex flex-col justify-between bg-eco-grid p-8"
    @click="emit('wake')"
    @touchstart.passive="emit('wake')"
  >
    <!-- 顶部品牌与时间 -->
    <div class="flex items-center justify-between rounded-2xl border border-canvas-border bg-white px-8 py-5 shadow-kiosk">
      <div class="flex items-center gap-4">
        <StationEmblem :size="60" />
        <div>
          <h1 class="text-3xl font-bold tracking-wide text-forest-800">{{ content.site.stationName }}</h1>
          <p class="mt-0.5 text-lg text-canvas-muted">{{ content.site.slogan }}</p>
        </div>
      </div>
      <div class="text-right">
        <div class="text-4xl font-bold text-forest-800 tabular-nums">{{ clockText }}</div>
        <div class="mt-1 text-base font-medium text-canvas-muted">{{ dateText }}</div>
      </div>
    </div>

    <!-- 中央大幅生态海报轮播 -->
    <div class="my-6 grid flex-1 grid-cols-12 gap-6 overflow-hidden">
      <div class="relative col-span-8 overflow-hidden rounded-3xl border-2 border-white bg-white shadow-kiosk-lg">
        <img
          :src="currentBanner.image"
          :alt="currentBanner.title"
          class="h-full w-full object-cover"
        />
        <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-900/90 via-forest-900/65 to-transparent p-8 text-white">
          <span class="inline-block rounded-full bg-pine-500 px-4 py-1 text-sm font-semibold">
            {{ currentBanner.tag }}
          </span>
          <h2 class="mt-3 text-4xl font-bold leading-tight">{{ currentBanner.title }}</h2>
          <p class="mt-2 text-xl text-forest-100">{{ currentBanner.subtitle }}</p>
        </div>
      </div>

      <div class="col-span-4 flex flex-col justify-between gap-4">
        <div class="grid flex-1 grid-cols-1 gap-4">
          <div
            v-for="kpi in content.kpis.slice(0, 4)"
            :key="kpi.id"
            class="flex items-center justify-between rounded-2xl border border-canvas-border bg-white px-6 py-4 shadow-kiosk"
          >
            <div>
              <div class="text-base font-medium text-canvas-muted">{{ kpi.label }}</div>
              <div class="mt-1 text-sm text-forest-600">{{ kpi.trend }}</div>
            </div>
            <div class="text-right">
              <span class="text-4xl font-bold text-forest-700 tabular-nums">{{ kpi.value }}</span>
              <span class="ml-1 text-lg font-semibold text-canvas-muted">{{ kpi.unit }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部唤醒提示 -->
    <div class="flex items-center justify-between rounded-2xl border border-forest-200 bg-forest-700 px-8 py-5 text-white shadow-kiosk">
      <div class="flex items-center gap-3 text-lg">
        <ShieldCheck class="h-6 w-6 text-pine-300" />
        <span>{{ content.site.dutyStatus }}</span>
      </div>
      <div class="flex items-center gap-3 rounded-full bg-white px-7 py-2.5 text-xl font-bold text-forest-800 shadow">
        <Hand class="h-6 w-6 text-pine-500" />
        <span>轻触屏幕任意位置 · 查看工作成果与流程</span>
      </div>
    </div>
  </div>
</template>
