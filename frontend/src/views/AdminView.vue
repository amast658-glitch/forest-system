<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  Award,
  CheckCircle2,
  FileText,
  GitBranch,
  Lock,
  LogOut,
  Monitor,
  Newspaper,
  Settings,
  AlertTriangle,
} from 'lucide-vue-next'
import type { KioskContent } from '../types/content'
import { checkAuth, fetchContent, loginAdmin, logoutAdmin } from '../api/client'
import StationEmblem from '../components/kiosk/StationEmblem.vue'
import AdminUpdatesTab from '../components/admin/AdminUpdatesTab.vue'
import AdminAchievementsTab from '../components/admin/AdminAchievementsTab.vue'
import AdminWorkflowsTab from '../components/admin/AdminWorkflowsTab.vue'
import AdminDocumentsTab from '../components/admin/AdminDocumentsTab.vue'
import AdminSettingsTab from '../components/admin/AdminSettingsTab.vue'

const emit = defineEmits<{
  openKiosk: []
}>()

type AdminTab = 'updates' | 'achievements' | 'workflows' | 'documents' | 'settings'

const authenticated = ref(false)
const isDefaultPassword = ref(false)
const checking = ref(true)
const password = ref('')
const loginErr = ref('')
const loggingIn = ref(false)

const activeTab = ref<AdminTab>('updates')
const content = ref<KioskContent | null>(null)
const toast = ref<{ msg: string; type: 'success' | 'error' } | null>(null)

function showToast(msg: string, type: 'success' | 'error' = 'success') {
  toast.value = { msg, type }
  window.setTimeout(() => {
    if (toast.value?.msg === msg) toast.value = null
  }, 3600)
}

async function loadData() {
  const res = await fetchContent()
  content.value = res.data
}

async function handleLogin() {
  if (!password.value.trim()) {
    loginErr.value = '请输入管理口令'
    return
  }
  loggingIn.value = true
  loginErr.value = ''
  try {
    const res = await loginAdmin(password.value.trim())
    authenticated.value = true
    isDefaultPassword.value = res.isDefaultPassword
    password.value = ''
    await loadData()
  } catch (err) {
    loginErr.value = err instanceof Error ? err.message : '登录失败'
  } finally {
    loggingIn.value = false
  }
}

async function handleLogout() {
  await logoutAdmin()
  authenticated.value = false
  content.value = null
}

onMounted(async () => {
  try {
    const res = await checkAuth()
    authenticated.value = res.authenticated
    isDefaultPassword.value = res.isDefaultPassword
    if (res.authenticated) {
      await loadData()
    }
  } catch {
    authenticated.value = false
  } finally {
    checking.value = false
  }
})
</script>

<template>
  <div class="min-h-screen bg-canvas-base text-canvas-ink">
    <!-- 检查登录态 -->
    <div v-if="checking" class="flex min-h-screen items-center justify-center text-base text-canvas-muted">
      正在连接城东街道林业站内容发布后台...
    </div>

    <!-- 登录卡片 -->
    <div v-else-if="!authenticated" class="flex min-h-screen flex-col items-center justify-center p-5">
      <div class="w-full max-w-md rounded-3xl border border-canvas-border bg-white p-8 shadow-kiosk-lg">
        <div class="flex flex-col items-center text-center">
          <StationEmblem :size="64" />
          <h1 class="mt-4 text-2xl font-extrabold text-forest-900">城东街道林业站</h1>
          <p class="mt-1 text-sm font-medium text-canvas-muted">大屏内容与动态发布后台（手机 / 电脑通用）</p>
        </div>

        <form class="mt-7 space-y-4" @submit.prevent="handleLogin">
          <div>
            <label class="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-canvas-ink">
              <Lock class="h-4 w-4 text-forest-600" />
              <span>工作人员管理口令</span>
            </label>
            <input
              v-model="password"
              type="password"
              autocomplete="current-password"
              placeholder="请输入管理口令"
              class="w-full rounded-xl border border-canvas-border px-4 py-3 text-base focus:border-forest-600 focus:outline-none"
            />
          </div>

          <p v-if="loginErr" class="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
            {{ loginErr }}
          </p>

          <button
            type="submit"
            :disabled="loggingIn"
            class="w-full rounded-xl bg-forest-700 py-3.5 text-base font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50"
          >
            {{ loggingIn ? '正在验证...' : '进入发布后台' }}
          </button>
        </form>

        <div
          v-if="isDefaultPassword"
          class="mt-5 rounded-xl border border-pine-200 bg-pine-50 p-3.5 text-xs leading-relaxed text-pine-600"
        >
          <strong>首次使用提示：</strong>默认管理口令为 <code class="rounded bg-white px-1.5 py-0.5 font-mono font-bold text-forest-900">cdly2026</code>，登录后可在「站点与运维」中修改。
        </div>

        <button
          type="button"
          class="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-canvas-border py-2.5 text-sm font-bold text-forest-700 hover:bg-forest-50"
          @click="emit('openKiosk')"
        >
          <Monitor class="h-4 w-4" />
          <span>返回大屏展示页面</span>
        </button>
      </div>
    </div>

    <!-- 已登录管理界面 -->
    <div v-else class="flex min-h-screen flex-col">
      <!-- 顶部栏 -->
      <header class="sticky top-0 z-20 border-b border-canvas-border bg-white px-4 py-3 shadow-sm sm:px-6">
        <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <StationEmblem :size="40" />
            <div>
              <div class="text-lg font-extrabold text-forest-900">
                {{ content?.site.stationName || '城东街道林业站' }} · 内容发布后台
              </div>
              <div class="text-xs text-canvas-muted">修改保存后，大厅触屏一体机将在 15 秒内自动刷新</div>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              class="flex items-center gap-1.5 rounded-xl border border-forest-300 bg-forest-50 px-3.5 py-2 text-sm font-bold text-forest-800 hover:bg-forest-100"
              @click="emit('openKiosk')"
            >
              <Monitor class="h-4 w-4" />
              <span>预览大屏</span>
            </button>
            <button
              type="button"
              class="flex items-center gap-1.5 rounded-xl border border-canvas-border bg-white px-3.5 py-2 text-sm font-bold text-canvas-muted hover:bg-canvas-base"
              @click="handleLogout"
            >
              <LogOut class="h-4 w-4" />
              <span>退出</span>
            </button>
          </div>
        </div>
      </header>

      <!-- 默认密码安全提醒条 -->
      <div
        v-if="isDefaultPassword"
        class="border-b border-pine-200 bg-pine-50 px-4 py-2.5 text-center text-xs font-semibold text-pine-600"
      >
        <AlertTriangle class="mr-1 inline h-4 w-4" />
        当前仍在使用默认口令（cdly2026），建议在「站点与运维」中修改为专属口令。
      </div>

      <!-- 导航标签 -->
      <div class="border-b border-canvas-border bg-white px-4 sm:px-6">
        <div class="mx-auto flex max-w-6xl gap-2 overflow-x-auto py-2.5">
          <button
            type="button"
            class="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            :class="activeTab === 'updates' ? 'bg-forest-700 text-white shadow' : 'text-canvas-ink hover:bg-canvas-base'"
            @click="activeTab = 'updates'"
          >
            <Newspaper class="h-4 w-4" />
            <span>工作动态</span>
          </button>
          <button
            type="button"
            class="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            :class="activeTab === 'achievements' ? 'bg-forest-700 text-white shadow' : 'text-canvas-ink hover:bg-canvas-base'"
            @click="activeTab = 'achievements'"
          >
            <Award class="h-4 w-4" />
            <span>工作成果与指标</span>
          </button>
          <button
            type="button"
            class="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            :class="activeTab === 'workflows' ? 'bg-forest-700 text-white shadow' : 'text-canvas-ink hover:bg-canvas-base'"
            @click="activeTab = 'workflows'"
          >
            <GitBranch class="h-4 w-4" />
            <span>林业工作流程</span>
          </button>
          <button
            type="button"
            class="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            :class="activeTab === 'documents' ? 'bg-forest-700 text-white shadow' : 'text-canvas-ink hover:bg-canvas-base'"
            @click="activeTab = 'documents'"
          >
            <FileText class="h-4 w-4" />
            <span>预案与文件识别</span>
          </button>
          <button
            type="button"
            class="flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
            :class="activeTab === 'settings' ? 'bg-forest-700 text-white shadow' : 'text-canvas-ink hover:bg-canvas-base'"
            @click="activeTab = 'settings'"
          >
            <Settings class="h-4 w-4" />
            <span>站点与运维</span>
          </button>
        </div>
      </div>

      <!-- 主内容区 -->
      <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        <template v-if="content">
          <AdminUpdatesTab
            v-if="activeTab === 'updates'"
            :content="content"
            @updated="(d) => (content = d)"
            @notify="showToast"
          />
          <AdminAchievementsTab
            v-else-if="activeTab === 'achievements'"
            :content="content"
            @updated="(d) => (content = d)"
            @notify="showToast"
          />
          <AdminWorkflowsTab
            v-else-if="activeTab === 'workflows'"
            :content="content"
            @updated="(d) => (content = d)"
            @notify="showToast"
          />
          <AdminDocumentsTab
            v-else-if="activeTab === 'documents'"
            :content="content"
            @updated="(d) => (content = d)"
            @notify="showToast"
          />
          <AdminSettingsTab
            v-else
            :content="content"
            @updated="(d) => (content = d)"
            @notify="showToast"
          />
        </template>
      </main>
    </div>

    <!-- 全局提示气泡 -->
    <Transition name="modal-fade">
      <div
        v-if="toast"
        class="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold text-white shadow-xl"
        :class="toast.type === 'error' ? 'bg-red-600' : 'bg-forest-700'"
      >
        <CheckCircle2 v-if="toast.type !== 'error'" class="h-4 w-4 text-pine-300" />
        <span>{{ toast.msg }}</span>
      </div>
    </Transition>
  </div>
</template>
