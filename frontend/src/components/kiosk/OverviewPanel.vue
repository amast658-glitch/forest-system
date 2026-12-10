<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  ArrowRight,
  Award,
  Bell,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  FolderOpen,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  Trees,
  Users,
} from 'lucide-vue-next'
import type { KioskContent, KioskTab, UpdateItem } from '../../types/content'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  navigate: [tab: KioskTab]
  openUpdate: [item: UpdateItem]
  openWorkflow: [workflowId: string]
  openDocuments: []
}>()

const bannerIdx = ref(0)
const noticeIdx = ref(0)
let carouselTimer: number | null = null

const currentBanner = computed(() => {
  const list = props.content.heroBanners
  if (!list || list.length === 0) {
    return {
      id: 'fallback',
      title: props.content.site.stationName,
      subtitle: props.content.site.slogan,
      tag: '生态护林',
      image: '/seed-images/forest-canopy.svg',
    }
  }
  return list[bannerIdx.value % list.length]
})

const latestUpdates = computed(() => {
  return [...props.content.updates]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return b.date.localeCompare(a.date)
    })
    .slice(0, 3)
})

const topWorkflows = computed(() => props.content.workflows.slice(0, 3))

function nextBanner() {
  if (props.content.heroBanners.length > 1) {
    bannerIdx.value = (bannerIdx.value + 1) % props.content.heroBanners.length
  }
}

function prevBanner() {
  if (props.content.heroBanners.length > 1) {
    bannerIdx.value =
      (bannerIdx.value - 1 + props.content.heroBanners.length) % props.content.heroBanners.length
  }
}

function getKpiIcon(name: string) {
  const map: Record<string, unknown> = {
    trees: Trees,
    compass: Compass,
    shield: ShieldCheck,
    sprout: Sprout,
    award: Award,
    users: Users,
  }
  return map[name] || Trees
}

function getKpiAccentClasses(accent: string) {
  switch (accent) {
    case 'pine':
      return {
        iconBg: 'bg-pine-100 text-pine-600',
        bar: 'bg-pine-500',
        value: 'text-pine-600',
      }
    case 'emerald':
      return {
        iconBg: 'bg-emerald-100 text-emerald-700',
        bar: 'bg-emerald-600',
        value: 'text-emerald-700',
      }
    case 'teal':
      return {
        iconBg: 'bg-teal-100 text-teal-700',
        bar: 'bg-teal-600',
        value: 'text-teal-700',
      }
    default:
      return {
        iconBg: 'bg-forest-100 text-forest-700',
        bar: 'bg-forest-600',
        value: 'text-forest-700',
      }
  }
}

onMounted(() => {
  carouselTimer = window.setInterval(() => {
    nextBanner()
    if (props.content.site.noticeTicker.length > 1) {
      noticeIdx.value = (noticeIdx.value + 1) % props.content.site.noticeTicker.length
    }
  }, 8000)
})

onUnmounted(() => {
  if (carouselTimer) window.clearInterval(carouselTimer)
})
</script>

<template>
  <div class="flex h-full flex-col gap-4 overflow-y-auto custom-scroll pr-1">
    <!-- 顶部公告速递条 -->
    <div
      v-if="content.site.noticeTicker.length > 0"
      class="flex shrink-0 items-center justify-between gap-4 rounded-2xl border border-pine-200 bg-pine-50 px-5 py-3 shadow-sm"
    >
      <div class="flex min-w-0 items-center gap-3">
        <span class="flex shrink-0 items-center gap-1.5 rounded-full bg-pine-500 px-3.5 py-1 text-sm font-bold text-white">
          <Bell class="h-4 w-4" />
          <span>林站提示</span>
        </span>
        <p class="truncate text-base font-semibold text-canvas-ink">
          {{ content.site.noticeTicker[noticeIdx % content.site.noticeTicker.length] }}
        </p>
      </div>
      <div v-if="content.site.noticeTicker.length > 1" class="flex shrink-0 items-center gap-1.5">
        <button
          v-for="(_, i) in content.site.noticeTicker"
          :key="i"
          type="button"
          class="h-2.5 rounded-full transition-all"
          :class="i === noticeIdx % content.site.noticeTicker.length ? 'w-7 bg-pine-500' : 'w-2.5 bg-pine-200'"
          :aria-label="`切换到第 ${i + 1} 条公告`"
          @click="noticeIdx = i"
        />
      </div>
    </div>

    <!-- 第一行：大幅生态轮播 + 林业站简介与窗口信息 -->
    <div class="grid shrink-0 grid-cols-12 gap-4">
      <!-- 轮播主视觉 -->
      <div class="relative col-span-7 h-[300px] overflow-hidden rounded-3xl border border-canvas-border bg-white shadow-kiosk xl:h-[316px]">
        <img
          :src="currentBanner.image"
          :alt="currentBanner.title"
          class="h-full w-full object-cover"
        />
        <div class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-900/95 via-forest-900/75 to-transparent px-7 pb-5 pt-20 text-white">
          <div class="flex items-end justify-between gap-4">
            <div class="min-w-0 flex-1">
              <span class="inline-block rounded-full bg-pine-500 px-3.5 py-1 text-xs font-bold tracking-wider text-white">
                {{ currentBanner.tag }}
              </span>
              <h2 class="mt-2 text-2xl font-bold leading-snug xl:text-3xl">
                {{ currentBanner.title }}
              </h2>
              <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-forest-100 xl:text-base">
                {{ currentBanner.subtitle }}
              </p>
            </div>
            <div v-if="content.heroBanners.length > 1" class="flex shrink-0 items-center gap-2 pb-1">
              <button
                type="button"
                class="touch-press flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-forest-900 shadow"
                aria-label="上一张海报"
                @click="prevBanner"
              >
                <ChevronLeft class="h-6 w-6" />
              </button>
              <button
                type="button"
                class="touch-press flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-forest-900 shadow"
                aria-label="下一张海报"
                @click="nextBanner"
              >
                <ChevronRight class="h-6 w-6" />
              </button>
            </div>
          </div>
          <div v-if="content.heroBanners.length > 1" class="mt-4 flex items-center gap-2">
            <button
              v-for="(item, idx) in content.heroBanners"
              :key="item.id"
              type="button"
              class="h-2 rounded-full transition-all"
              :class="idx === bannerIdx % content.heroBanners.length ? 'w-8 bg-pine-300' : 'w-2.5 bg-white/50'"
              :aria-label="`切换到海报 ${idx + 1}`"
              @click="bannerIdx = idx"
            />
          </div>
        </div>
      </div>

      <!-- 右侧：站点定位与便民服务名片 -->
      <div class="col-span-5 flex h-[300px] flex-col justify-between overflow-hidden rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk xl:h-[316px]">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="rounded-full bg-forest-50 px-3 py-1 text-xs font-bold text-forest-700">
              林业站职能概览
            </span>
            <span class="text-xs font-medium text-canvas-muted">生态公开 · 便民直达</span>
          </div>
          <h3 class="mt-2.5 truncate text-xl font-bold text-forest-900">
            {{ content.site.slogan }}
          </h3>
          <p class="mt-2 line-clamp-3 text-sm leading-relaxed text-canvas-muted">
            {{ content.site.stationIntro }}
          </p>
        </div>

        <div class="mt-3 space-y-1.5 rounded-2xl border border-forest-100 bg-forest-50/70 px-4 py-3 text-sm">
          <div class="flex items-center gap-2.5 text-canvas-ink">
            <MapPin class="h-4 w-4 shrink-0 text-forest-600" />
            <span class="font-semibold">窗口地址：</span>
            <span class="truncate text-canvas-muted">{{ content.site.officeAddress }}</span>
          </div>
          <div class="flex items-center gap-2.5 text-canvas-ink">
            <Clock class="h-4 w-4 shrink-0 text-forest-600" />
            <span class="font-semibold">服务时间：</span>
            <span class="truncate text-canvas-muted">{{ content.site.officeHours }}</span>
          </div>
          <div class="flex items-center gap-2.5 text-canvas-ink">
            <Phone class="h-4 w-4 shrink-0 text-forest-600" />
            <span class="font-semibold">值班咨询：</span>
            <span class="truncate font-medium text-forest-700">{{ content.site.servicePhone }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 第二行：4 大核心成果指标卡片 -->
    <div class="grid shrink-0 grid-cols-4 gap-4">
      <button
        v-for="kpi in content.kpis.slice(0, 4)"
        :key="kpi.id"
        type="button"
        class="touch-press group relative overflow-hidden rounded-2xl border border-canvas-border bg-white p-5 text-left shadow-kiosk hover:border-forest-300"
        @click="emit('navigate', 'achievements')"
      >
        <div
          class="absolute inset-y-0 left-0 w-1.5"
          :class="getKpiAccentClasses(kpi.accent).bar"
        />
        <div class="flex items-start justify-between gap-2 pl-2">
          <div>
            <div class="text-sm font-semibold text-canvas-muted xl:text-base">{{ kpi.label }}</div>
            <div class="mt-2 flex items-baseline gap-1.5">
              <span
                class="text-3xl font-extrabold tracking-tight tabular-nums xl:text-4xl"
                :class="getKpiAccentClasses(kpi.accent).value"
              >
                {{ kpi.value }}
              </span>
              <span class="text-base font-bold text-canvas-muted">{{ kpi.unit }}</span>
            </div>
          </div>
          <div
            class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            :class="getKpiAccentClasses(kpi.accent).iconBg"
          >
            <component :is="getKpiIcon(kpi.icon)" class="h-6 w-6" />
          </div>
        </div>
        <div class="mt-2.5 pl-2 text-xs font-medium text-forest-700 xl:text-sm">
          {{ kpi.trend }}
        </div>
      </button>
    </div>

    <!-- 第三行：最新工作动态速览 + 林业工作流程直达 -->
    <div class="grid shrink-0 grid-cols-12 gap-4">
      <!-- 最新工作动态速览 -->
      <div class="col-span-6 flex flex-col rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk">
        <div class="mb-3 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-100 text-forest-700">
              <FileText class="h-5 w-5" />
            </span>
            <h3 class="text-lg font-bold text-canvas-ink xl:text-xl">最新工作动态</h3>
          </div>
          <button
            type="button"
            class="touch-press flex items-center gap-1 rounded-full bg-forest-50 px-4 py-1.5 text-sm font-bold text-forest-700 hover:bg-forest-100"
            @click="emit('navigate', 'updates')"
          >
            <span>全部动态</span>
            <ArrowRight class="h-4 w-4" />
          </button>
        </div>

        <div class="grid flex-1 grid-cols-1 gap-2.5">
          <button
            v-for="item in latestUpdates"
            :key="item.id"
            type="button"
            class="touch-press flex items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-canvas-base/60 px-4 py-3 text-left hover:border-forest-300 hover:bg-forest-50/60"
            @click="emit('openUpdate', item)"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span
                  v-if="item.pinned"
                  class="shrink-0 rounded bg-pine-500 px-2 py-0.5 text-xs font-bold text-white"
                >
                  置顶
                </span>
                <span class="shrink-0 rounded bg-forest-100 px-2 py-0.5 text-xs font-bold text-forest-700">
                  {{ item.category }}
                </span>
                <span class="truncate text-base font-bold text-canvas-ink">
                  {{ item.title }}
                </span>
              </div>
            </div>
            <span class="shrink-0 text-sm font-medium text-canvas-muted tabular-nums">
              {{ item.date }}
            </span>
          </button>
        </div>
      </div>

      <!-- 林业工作基本流程直达 -->
      <div class="col-span-6 flex flex-col rounded-3xl border border-canvas-border bg-white p-5 shadow-kiosk">
        <div class="mb-3 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-pine-100 text-pine-600">
              <CalendarCheck class="h-5 w-5" />
            </span>
            <h3 class="text-lg font-bold text-canvas-ink xl:text-xl">林业工作基本流程速查</h3>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="touch-press flex items-center gap-1.5 rounded-full border border-forest-200 bg-forest-50 px-3.5 py-1.5 text-sm font-bold text-forest-800 hover:bg-forest-100"
              @click="emit('openDocuments')"
            >
              <FolderOpen class="h-4 w-4" />
              <span>预案文件库 ({{ content.documents?.length || 0 }})</span>
            </button>
            <button
              type="button"
              class="touch-press flex items-center gap-1 rounded-full bg-pine-50 px-4 py-1.5 text-sm font-bold text-pine-600 hover:bg-pine-100"
              @click="emit('navigate', 'workflows')"
            >
              <span>全部流程</span>
              <ArrowRight class="h-4 w-4" />
            </button>
          </div>
        </div>

        <div class="grid flex-1 grid-cols-3 gap-3">
          <button
            v-for="wf in topWorkflows"
            :key="wf.id"
            type="button"
            class="touch-press flex flex-col justify-between rounded-2xl border p-4 text-left"
            :class="
              wf.mode === 'periodic'
                ? 'border-forest-300 bg-forest-50/90 hover:bg-forest-100/70'
                : 'border-canvas-border bg-canvas-base/60 hover:border-forest-300 hover:bg-forest-50/50'
            "
            @click="emit('openWorkflow', wf.id)"
          >
            <div>
              <span
                class="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
                :class="
                  wf.mode === 'periodic'
                    ? 'bg-forest-700 text-white'
                    : 'bg-white text-canvas-muted border border-canvas-border'
                "
              >
                {{ wf.mode === 'periodic' ? '分级周期机制' : '分步办事流程' }}
              </span>
              <h4 class="mt-2.5 text-base font-bold text-forest-900">
                {{ wf.shortTitle || wf.title }}
              </h4>
              <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-canvas-muted">
                {{ wf.summary }}
              </p>
            </div>
            <div class="mt-3 flex items-center gap-1 text-xs font-bold text-forest-700">
              <span>点击查看详解</span>
              <ArrowRight class="h-3.5 w-3.5" />
            </div>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
