<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import {
  Award,
  GitBranch,
  Home,
  Newspaper,
  ShieldCheck,
  WifiOff,
  CheckCircle2,
} from 'lucide-vue-next'
import type { KioskContent, KioskTab, UpdateItem } from '../types/content'
import { fetchContent, fetchMeta } from '../api/client'
import StationEmblem from '../components/kiosk/StationEmblem.vue'
import OverviewPanel from '../components/kiosk/OverviewPanel.vue'
import AchievementsPanel from '../components/kiosk/AchievementsPanel.vue'
import UpdatesPanel from '../components/kiosk/UpdatesPanel.vue'
import WorkflowsPanel from '../components/kiosk/WorkflowsPanel.vue'
import ImageLightbox from '../components/kiosk/ImageLightbox.vue'
import DocumentViewerModal from '../components/kiosk/DocumentViewerModal.vue'
import ScreensaverOverlay from '../components/kiosk/ScreensaverOverlay.vue'
import MaintenanceModal from '../components/kiosk/MaintenanceModal.vue'

const emit = defineEmits<{
  openAdmin: []
}>()

const content = ref<KioskContent | null>(null)
const fromCache = ref(false)
const loadError = ref('')
const activeTab = ref<KioskTab>('overview')

const pendingUpdate = ref<UpdateItem | null>(null)
const pendingWorkflowId = ref<string | null>(null)
const pendingWorkflowSubTab = ref<'workflows' | 'documents' | null>(null)
const viewingDocumentId = ref<string | null>(null)

const lightboxImages = ref<string[]>([])
const lightboxIndex = ref(0)
const showMaintenance = ref(false)
const isIdleScreensaver = ref(false)
const syncToast = ref('')

// 实时时钟
const clockText = ref('')
const dateText = ref('')

// 5 连击徽标触发隐藏维护入口
let tapCount = 0
let tapResetTimer: number | null = null
let clockTimer: number | null = null
let pollTimer: number | null = null
let idleTimer: number | null = null

const navItems: { id: KioskTab; label: string; desc: string; icon: unknown }[] = [
  { id: 'overview', label: '首页总览', desc: '林站概览与核心指标', icon: Home },
  { id: 'achievements', label: '工作成果', desc: '生态成效与年度图表', icon: Award },
  { id: 'updates', label: '最新动态', desc: '巡林资讯与工作通知', icon: Newspaper },
  { id: 'workflows', label: '工作流程', desc: '流程指引与预案文件库', icon: GitBranch },
]

function updateClock() {
  const now = new Date()
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  clockText.value = `${hh}:${mm}`
  dateText.value = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${weekdays[now.getDay()]}`
}

async function loadAllContent(showToastOnUpdate = false) {
  try {
    const res = await fetchContent()
    content.value = res.data
    fromCache.value = res.fromCache
    loadError.value = ''
    resetIdleTimer()
    if (showToastOnUpdate) {
      syncToast.value = '已同步最新工作内容'
      window.setTimeout(() => {
        syncToast.value = ''
      }, 3200)
    }
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : '无法连接到本地数据服务'
  }
}

async function pollVersion() {
  if (!content.value) return
  try {
    const meta = await fetchMeta()
    if (meta.version !== content.value.version || meta.updatedAt !== content.value.updatedAt) {
      await loadAllContent(true)
    } else if (fromCache.value) {
      fromCache.value = false
    }
  } catch {
    // 静默重试，不影响大屏展示
  }
}

function resetIdleTimer() {
  if (idleTimer) window.clearTimeout(idleTimer)
  const timeoutSec = content.value?.site?.idleTimeoutSeconds || 180
  if (timeoutSec <= 0) return
  idleTimer = window.setTimeout(() => {
    if (!showMaintenance.value) {
      lightboxImages.value = []
      viewingDocumentId.value = null
      activeTab.value = 'overview'
      isIdleScreensaver.value = true
    }
  }, timeoutSec * 1000)
}

function handleUserActivity() {
  if (isIdleScreensaver.value) return
  resetIdleTimer()
}

function wakeFromScreensaver() {
  isIdleScreensaver.value = false
  activeTab.value = 'overview'
  resetIdleTimer()
}

function handleEmblemTap() {
  tapCount += 1
  if (tapResetTimer) window.clearTimeout(tapResetTimer)
  if (tapCount >= 5) {
    tapCount = 0
    showMaintenance.value = true
    return
  }
  tapResetTimer = window.setTimeout(() => {
    tapCount = 0
  }, 2400)
}

function openUpdateFromOverview(item: UpdateItem) {
  pendingUpdate.value = item
  activeTab.value = 'updates'
}

function openWorkflowFromOverview(id: string) {
  pendingWorkflowSubTab.value = 'workflows'
  pendingWorkflowId.value = id
  activeTab.value = 'workflows'
}

function openDocumentsFromOverview() {
  pendingWorkflowSubTab.value = 'documents'
  activeTab.value = 'workflows'
}

function jumpToWorkflowFromDocument(workflowId: string) {
  viewingDocumentId.value = null
  pendingWorkflowSubTab.value = 'workflows'
  pendingWorkflowId.value = workflowId
  activeTab.value = 'workflows'
}

function openLightbox(images: string[], index: number) {
  lightboxImages.value = images
  lightboxIndex.value = index
}

function preventContextMenu(e: MouseEvent) {
  if (!showMaintenance.value) {
    e.preventDefault()
  }
}

onMounted(() => {
  updateClock()
  clockTimer = window.setInterval(updateClock, 1000 * 10)
  loadAllContent(false)
  pollTimer = window.setInterval(pollVersion, 15000)

  window.addEventListener('pointerdown', handleUserActivity, { passive: true })
  window.addEventListener('touchstart', handleUserActivity, { passive: true })
  window.addEventListener('contextmenu', preventContextMenu)
})

onUnmounted(() => {
  if (clockTimer) window.clearInterval(clockTimer)
  if (pollTimer) window.clearInterval(pollTimer)
  if (idleTimer) window.clearTimeout(idleTimer)
  if (tapResetTimer) window.clearTimeout(tapResetTimer)
  window.removeEventListener('pointerdown', handleUserActivity)
  window.removeEventListener('touchstart', handleUserActivity)
  window.removeEventListener('contextmenu', preventContextMenu)
})
</script>

<template>
  <div class="flex h-screen w-screen flex-col overflow-hidden bg-eco-grid">
    <!-- 顶部政务视觉栏 -->
    <header class="z-20 flex shrink-0 items-center justify-between border-b border-canvas-border bg-white px-6 py-3 shadow-sm">
      <!-- 左侧站徽与标题（连点 5 下唤起维护/扫码发动态入口） -->
      <button
        type="button"
        class="flex items-center gap-3.5 text-left focus:outline-none"
        title="城东街道林业站（工作人员连点5下可打开维护入口）"
        @click="handleEmblemTap"
      >
        <StationEmblem :size="50" />
        <div>
          <div class="flex items-center gap-2.5">
            <h1 class="text-2xl font-extrabold tracking-wide text-forest-900">
              {{ content?.site.stationName || '城东街道林业站' }}
            </h1>
            <span
              v-if="content?.site.showPlaceholderBadge"
              class="rounded-full border border-pine-300 bg-pine-50 px-2.5 py-0.5 text-xs font-bold text-pine-600"
            >
              示例数据占位中 · 可在后台替换
            </span>
          </div>
          <p class="text-sm font-medium text-canvas-muted">
            {{ content?.site.subtitle || '生态护林 · 智慧公开服务平台' }}
          </p>
        </div>
      </button>

      <!-- 右侧运行状态 + 实时时间 -->
      <div class="flex items-center gap-5">
        <div
          v-if="fromCache"
          class="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-sm font-bold text-amber-800"
        >
          <WifiOff class="h-4 w-4" />
          <span>离线缓存展示中</span>
        </div>
        <div
          v-else-if="content?.site.dutyStatus"
          class="hidden items-center gap-2 rounded-full border border-forest-200 bg-forest-50 px-4 py-1.5 text-sm font-bold text-forest-800 lg:flex"
        >
          <ShieldCheck class="h-4 w-4 text-forest-600" />
          <span>{{ content.site.dutyStatus }}</span>
        </div>

        <div class="flex items-baseline gap-3 border-l border-canvas-border pl-5">
          <span class="text-sm font-semibold text-canvas-muted">{{ dateText }}</span>
          <span class="text-3xl font-extrabold text-forest-800 tabular-nums">{{ clockText }}</span>
        </div>
      </div>
    </header>

    <!-- 主展示视口 -->
    <main class="relative flex-1 overflow-hidden px-6 py-4">
      <div v-if="!content && !loadError" class="flex h-full items-center justify-center">
        <div class="rounded-3xl border border-canvas-border bg-white px-10 py-8 text-center shadow-kiosk">
          <div class="text-xl font-bold text-forest-800">正在加载城东街道林业站可视化数据...</div>
          <p class="mt-2 text-sm text-canvas-muted">本地极速载入中</p>
        </div>
      </div>

      <div v-else-if="loadError && !content" class="flex h-full items-center justify-center">
        <div class="max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-kiosk">
          <div class="text-xl font-bold text-red-700">暂时无法连接本地数据服务</div>
          <p class="mt-2 text-sm text-canvas-muted">{{ loadError }}</p>
          <button
            type="button"
            class="touch-press mt-5 rounded-xl bg-forest-700 px-6 py-3 text-base font-bold text-white"
            @click="loadAllContent(false)"
          >
            点击重试连接
          </button>
        </div>
      </div>

      <Transition v-else-if="content" name="panel-fade" mode="out-in">
        <OverviewPanel
          v-if="activeTab === 'overview'"
          key="overview"
          :content="content"
          @navigate="(tab) => (activeTab = tab)"
          @open-update="openUpdateFromOverview"
          @open-workflow="openWorkflowFromOverview"
          @open-documents="openDocumentsFromOverview"
        />
        <AchievementsPanel
          v-else-if="activeTab === 'achievements'"
          key="achievements"
          :content="content"
          @zoom-images="openLightbox"
        />
        <UpdatesPanel
          v-else-if="activeTab === 'updates'"
          key="updates"
          :content="content"
          :initial-open-update="pendingUpdate"
          @consumed-initial="pendingUpdate = null"
          @zoom-images="openLightbox"
        />
        <WorkflowsPanel
          v-else
          key="workflows"
          :content="content"
          :initial-workflow-id="pendingWorkflowId"
          :initial-sub-tab="pendingWorkflowSubTab"
          @consumed-initial="pendingWorkflowId = null; pendingWorkflowSubTab = null"
          @open-document="(id) => (viewingDocumentId = id)"
        />
      </Transition>

      <!-- 静默同步成功提示气泡 -->
      <Transition name="modal-fade">
        <div
          v-if="syncToast"
          class="fixed right-8 top-24 z-30 flex items-center gap-2 rounded-full bg-forest-700 px-5 py-2.5 text-sm font-bold text-white shadow-lg"
        >
          <CheckCircle2 class="h-4 w-4 text-pine-300" />
          <span>{{ syncToast }}</span>
        </div>
      </Transition>
    </main>

    <!-- 底部黄金触达区导航栏（贴合大屏触控高度，单手可轻松点按） -->
    <nav class="z-20 shrink-0 border-t border-canvas-border bg-white px-6 py-3 shadow-dock">
      <div class="mx-auto grid max-w-6xl grid-cols-4 gap-4">
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          class="touch-press flex items-center justify-center gap-3.5 rounded-2xl border-2 px-5 py-3.5"
          :class="
            activeTab === item.id
              ? 'border-forest-700 bg-forest-700 text-white shadow-kiosk'
              : 'border-canvas-border bg-canvas-base/70 text-forest-900 hover:border-forest-300 hover:bg-forest-50'
          "
          @click="activeTab = item.id"
        >
          <component
            :is="item.icon"
            class="h-7 w-7 shrink-0"
            :class="activeTab === item.id ? 'text-pine-300' : 'text-forest-600'"
          />
          <div class="text-left">
            <div class="text-xl font-extrabold leading-tight">{{ item.label }}</div>
            <div
              class="hidden text-xs font-medium xl:block"
              :class="activeTab === item.id ? 'text-forest-100' : 'text-canvas-muted'"
            >
              {{ item.desc }}
            </div>
          </div>
        </button>
      </div>
    </nav>

    <!-- 全屏大图查看 -->
    <ImageLightbox
      v-if="lightboxImages.length > 0"
      :images="lightboxImages"
      :current-index="lightboxIndex"
      @change="(idx) => (lightboxIndex = idx)"
      @close="lightboxImages = []"
    />

    <!-- 制度与预案原文件阅览 + 智能流程定位弹窗 -->
    <Transition name="modal-fade">
      <DocumentViewerModal
        v-if="viewingDocumentId"
        :doc-id="viewingDocumentId"
        :allow-download="false"
        :show-jump-to-workflow="true"
        @close="viewingDocumentId = null"
        @jump-workflow="jumpToWorkflowFromDocument"
      />
    </Transition>

    <!-- 无人操作待机轮播屏保 -->
    <Transition name="modal-fade">
      <ScreensaverOverlay
        v-if="isIdleScreensaver && content"
        :content="content"
        :clock-text="clockText"
        :date-text="dateText"
        @wake="wakeFromScreensaver"
      />
    </Transition>

    <!-- 隐藏维护与扫码发动态弹窗 -->
    <Transition name="modal-fade">
      <MaintenanceModal
        v-if="showMaintenance"
        @close="showMaintenance = false"
        @refresh="loadAllContent(true)"
        @open-admin="showMaintenance = false; emit('openAdmin')"
      />
    </Transition>
  </div>
</template>
