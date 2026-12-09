<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RefreshCw, Settings, Smartphone, Wifi, X, RotateCcw } from 'lucide-vue-next'
import type { SystemInfo } from '../../types/content'
import { fetchSystemInfo } from '../../api/client'
import { generateQrSvg } from '../../utils/qrcode'

const emit = defineEmits<{
  close: []
  refresh: []
  openAdmin: []
}>()

const sysInfo = ref<SystemInfo | null>(null)
const qrSvg = ref('')
const primaryAdminUrl = ref('')
const loading = ref(true)
const errMsg = ref('')

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return h > 0 ? `${h} 小时 ${m} 分钟` : `${m} 分钟`
}

onMounted(async () => {
  try {
    const info = await fetchSystemInfo()
    sysInfo.value = info
    const url = info.lanUrls[0]?.adminUrl || info.localAdminUrl
    primaryAdminUrl.value = url
    qrSvg.value = await generateQrSvg(url)
  } catch (err) {
    errMsg.value = err instanceof Error ? err.message : '无法获取系统状态'
  } finally {
    loading.value = false
  }
})

function reloadPage() {
  window.location.reload()
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/70 p-6"
    @click.self="emit('close')"
  >
    <div class="w-full max-w-3xl overflow-hidden rounded-3xl border border-canvas-border bg-white shadow-2xl">
      <div class="flex items-center justify-between bg-forest-700 px-7 py-5 text-white">
        <div class="flex items-center gap-3">
          <Settings class="h-6 w-6 text-pine-300" />
          <div>
            <h2 class="text-xl font-bold">一体机维护与内容发布入口</h2>
            <p class="text-sm text-forest-100">仅限工作人员使用 · 支持同局域网手机/电脑扫码发布动态</p>
          </div>
        </div>
        <button
          type="button"
          class="touch-press flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          @click="emit('close')"
        >
          <X class="h-6 w-6" />
        </button>
      </div>

      <div class="p-7">
        <div v-if="loading" class="py-10 text-center text-lg text-canvas-muted">
          正在读取一体机网络与服务状态...
        </div>
        <div v-else-if="errMsg" class="rounded-xl bg-red-50 p-4 text-red-700">
          {{ errMsg }}
        </div>
        <div v-else-if="sysInfo" class="grid grid-cols-12 gap-6">
          <!-- 左侧：同事扫码发布二维码 -->
          <div class="col-span-5 flex flex-col items-center justify-center rounded-2xl border border-forest-100 bg-forest-50 p-5 text-center">
            <div class="mb-2 flex items-center gap-2 text-base font-bold text-forest-800">
              <Smartphone class="h-5 w-5 text-forest-600" />
              <span>同事扫码发布动态</span>
            </div>
            <div
              class="my-2 overflow-hidden rounded-xl border-2 border-white bg-white p-2 shadow-sm"
              v-html="qrSvg"
            />
            <p class="mt-2 break-all rounded-lg bg-white px-3 py-1.5 font-mono text-xs font-semibold text-forest-700">
              {{ primaryAdminUrl }}
            </p>
            <p class="mt-2 text-xs text-canvas-muted">
              手机或办公电脑连接街道同一 Wi-Fi / 局域网即可打开
            </p>
          </div>

          <!-- 右侧：运行状态与维护操作 -->
          <div class="col-span-7 flex flex-col justify-between gap-4">
            <div class="space-y-3 rounded-2xl border border-canvas-border bg-canvas-base p-4 text-sm">
              <div class="flex items-center justify-between">
                <span class="text-canvas-muted">主机名称</span>
                <span class="font-semibold text-canvas-ink">{{ sysInfo.hostname }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-canvas-muted">后端服务内存占用</span>
                <span class="font-semibold text-forest-700 tabular-nums">{{ sysInfo.serverRssMB }} MB</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-canvas-muted">服务已连续运行</span>
                <span class="font-semibold text-canvas-ink">{{ formatUptime(sysInfo.uptimeSeconds) }}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-canvas-muted">数据版本号 / 上传图片</span>
                <span class="font-semibold text-canvas-ink tabular-nums">
                  v{{ sysInfo.meta.version }} · {{ sysInfo.uploads.count }} 张
                </span>
              </div>
              <div v-if="sysInfo.lanUrls.length > 0" class="border-t border-canvas-border pt-2">
                <div class="mb-1 flex items-center gap-1.5 text-xs font-semibold text-forest-700">
                  <Wifi class="h-3.5 w-3.5" />
                  <span>可用局域网后台地址</span>
                </div>
                <div
                  v-for="item in sysInfo.lanUrls"
                  :key="item.ip"
                  class="truncate font-mono text-xs text-canvas-muted"
                >
                  {{ item.adminUrl }}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <button
                type="button"
                class="touch-press flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-forest-600 px-3 py-3.5 text-sm font-bold text-white shadow"
                @click="emit('openAdmin')"
              >
                <Settings class="h-4 w-4 shrink-0" />
                <span>在本机进入发布后台</span>
              </button>
              <button
                type="button"
                class="touch-press flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border-2 border-forest-600 bg-white px-3 py-3.5 text-sm font-bold text-forest-700"
                @click="emit('refresh'); emit('close')"
              >
                <RefreshCw class="h-4 w-4 shrink-0" />
                <span>立即同步最新内容</span>
              </button>
              <button
                type="button"
                class="touch-press flex items-center justify-center gap-2 rounded-xl border border-canvas-border bg-canvas-base px-4 py-3 text-sm font-semibold text-canvas-ink"
                @click="reloadPage"
              >
                <RotateCcw class="h-4 w-4" />
                <span>重载大屏页面</span>
              </button>
              <button
                type="button"
                class="touch-press flex items-center justify-center gap-2 rounded-xl border border-canvas-border bg-white px-4 py-3 text-sm font-semibold text-canvas-muted"
                @click="emit('close')"
              >
                <span>返回大屏展示</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
