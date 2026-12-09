<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Download, KeyRound, RotateCcw, Save, Smartphone, Upload } from 'lucide-vue-next'
import type { KioskContent, SiteSettings, SystemInfo } from '../../types/content'
import {
  changeAdminPassword,
  exportBackupBlob,
  fetchSystemInfo,
  importBackupData,
  resetSeedData,
  saveSiteSettings,
} from '../../api/client'
import { generateQrSvg } from '../../utils/qrcode'
import { cloneData } from '../../utils/clone'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  updated: [data: KioskContent]
  notify: [msg: string, type?: 'success' | 'error']
}>()

const siteDraft = ref<SiteSettings>(cloneData(props.content.site))
const tickerText = ref(props.content.site.noticeTicker.join('\n'))
const savingSite = ref(false)

const oldPwd = ref('')
const newPwd = ref('')
const confirmPwd = ref('')
const savingPwd = ref(false)

const sysInfo = ref<SystemInfo | null>(null)
const qrSvg = ref('')
const primaryUrl = ref('')

watch(
  () => props.content.site,
  (val) => {
    siteDraft.value = cloneData(val)
    tickerText.value = val.noticeTicker.join('\n')
  }
)

onMounted(async () => {
  try {
    const info = await fetchSystemInfo()
    sysInfo.value = info
    primaryUrl.value = info.lanUrls[0]?.adminUrl || info.localAdminUrl
    qrSvg.value = await generateQrSvg(primaryUrl.value)
  } catch {
    // ignore
  }
})

async function handleSaveSite() {
  savingSite.value = true
  try {
    const payload: SiteSettings = {
      ...siteDraft.value,
      noticeTicker: tickerText.value
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    }
    const next = await saveSiteSettings(payload)
    emit('updated', next)
    emit('notify', '站点信息与大屏设置已保存！')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '保存失败', 'error')
  } finally {
    savingSite.value = false
  }
}

async function handleChangePassword() {
  if (!oldPwd.value || !newPwd.value) {
    emit('notify', '请填写原口令和新口令', 'error')
    return
  }
  if (newPwd.value !== confirmPwd.value) {
    emit('notify', '两次输入的新口令不一致', 'error')
    return
  }
  savingPwd.value = true
  try {
    await changeAdminPassword(oldPwd.value, newPwd.value)
    oldPwd.value = ''
    newPwd.value = ''
    confirmPwd.value = ''
    emit('notify', '管理口令修改成功，请妥善保管！')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '修改失败', 'error')
  } finally {
    savingPwd.value = false
  }
}

async function handleExport() {
  try {
    const blob = await exportBackupBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `城东街道林业站-数据备份-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    emit('notify', '数据备份已导出下载')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '导出失败', 'error')
  }
}

async function handleImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const parsed = JSON.parse(text) as KioskContent
    if (!window.confirm('导入备份将覆盖当前大屏的全部文字与配置数据，确定继续吗？')) return
    const next = await importBackupData(parsed)
    emit('updated', next)
    emit('notify', '数据备份已恢复并同步大屏！')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '导入失败，请确认是有效的备份 JSON 文件', 'error')
  } finally {
    input.value = ''
  }
}

async function handleResetSeed() {
  if (!window.confirm('确定恢复到系统初始示例数据吗？系统会自动先将当前数据备份在 data/backups/ 目录下。')) {
    return
  }
  try {
    const next = await resetSeedData()
    emit('updated', next)
    emit('notify', '已恢复初始默认示例数据')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '重置失败', 'error')
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <!-- 左侧：站点基本信息与大屏行为 -->
    <div class="space-y-6 lg:col-span-7">
      <div class="rounded-2xl border border-canvas-border bg-white p-6 shadow-sm">
        <div class="mb-4 flex items-center justify-between border-b border-canvas-border pb-3">
          <h2 class="text-lg font-bold text-forest-900">站点基本信息与大屏设置</h2>
          <button
            type="button"
            :disabled="savingSite"
            class="flex items-center gap-1.5 rounded-xl bg-forest-700 px-4 py-2 text-sm font-bold text-white"
            @click="handleSaveSite"
          >
            <Save class="h-4 w-4" />
            <span>{{ savingSite ? '保存中...' : '保存设置' }}</span>
          </button>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">单位名称</label>
            <input v-model="siteDraft.stationName" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">副标题</label>
            <input v-model="siteDraft.subtitle" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1 block text-xs font-bold text-canvas-muted">顶部宣传标语</label>
            <input v-model="siteDraft.slogan" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1 block text-xs font-bold text-canvas-muted">林业站职能简介</label>
            <textarea v-model="siteDraft.stationIntro" rows="3" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1 block text-xs font-bold text-canvas-muted">右上角运行/防火状态提示</label>
            <input v-model="siteDraft.dutyStatus" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">窗口地址</label>
            <input v-model="siteDraft.officeAddress" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">服务时间</label>
            <input v-model="siteDraft.officeHours" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">值班咨询电话</label>
            <input v-model="siteDraft.servicePhone" type="text" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label class="mb-1 block text-xs font-bold text-canvas-muted">无人操作自动进入屏保（秒）</label>
            <input v-model.number="siteDraft.idleTimeoutSeconds" type="number" min="30" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label class="mb-1 block text-xs font-bold text-canvas-muted">首页顶部公告轮播条（每行一条）</label>
            <textarea v-model="tickerText" rows="3" class="w-full rounded-xl border border-canvas-border px-3.5 py-2 text-sm" />
          </div>
          <div class="flex items-center gap-2.5 sm:col-span-2">
            <input
              id="placeholder-badge"
              v-model="siteDraft.showPlaceholderBadge"
              type="checkbox"
              class="h-4 w-4 accent-forest-700"
            />
            <label for="placeholder-badge" class="text-sm font-semibold text-canvas-ink">
              在大屏左上角显示「示例数据占位中」提示标签（接入正式数据后请取消勾选）
            </label>
          </div>
        </div>
      </div>

      <!-- 修改管理口令 -->
      <div class="rounded-2xl border border-canvas-border bg-white p-6 shadow-sm">
        <div class="mb-4 flex items-center gap-2 text-lg font-bold text-forest-900">
          <KeyRound class="h-5 w-5 text-forest-600" />
          <span>修改内容发布口令</span>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            v-model="oldPwd"
            type="password"
            placeholder="当前口令"
            class="rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
          <input
            v-model="newPwd"
            type="password"
            placeholder="新口令（至少6位）"
            class="rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
          <input
            v-model="confirmPwd"
            type="password"
            placeholder="再次确认新口令"
            class="rounded-xl border border-canvas-border px-3.5 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          :disabled="savingPwd"
          class="mt-3 rounded-xl bg-forest-700 px-5 py-2 text-sm font-bold text-white"
          @click="handleChangePassword"
        >
          {{ savingPwd ? '提交中...' : '确认修改口令' }}
        </button>
      </div>
    </div>

    <!-- 右侧：局域网扫码发动态 + 备份与运维 -->
    <div class="space-y-6 lg:col-span-5">
      <div class="rounded-2xl border border-forest-200 bg-forest-50 p-6 text-center shadow-sm">
        <div class="flex items-center justify-center gap-2 text-base font-bold text-forest-900">
          <Smartphone class="h-5 w-5 text-forest-700" />
          <span>同局域网手机/电脑发布入口</span>
        </div>
        <p class="mt-1 text-xs text-canvas-muted">
          同事只要连接和一体机相同的街道 Wi-Fi 或网线，扫码或打开下方网址即可发动态
        </p>
        <div
          v-if="qrSvg"
          class="mx-auto my-4 inline-block rounded-2xl border-2 border-white bg-white p-2 shadow-sm"
          v-html="qrSvg"
        />
        <div class="break-all rounded-xl bg-white px-4 py-2 font-mono text-xs font-bold text-forest-800">
          {{ primaryUrl || 'http://127.0.0.1:8780/admin' }}
        </div>
        <div v-if="sysInfo" class="mt-4 flex justify-around border-t border-forest-200 pt-3 text-xs text-forest-900">
          <span>内存占用：<strong>{{ sysInfo.serverRssMB }} MB</strong></span>
          <span>数据版本：<strong>v{{ sysInfo.meta.version }}</strong></span>
          <span>已传图：<strong>{{ sysInfo.uploads.count }} 张</strong></span>
        </div>
      </div>

      <div class="rounded-2xl border border-canvas-border bg-white p-6 shadow-sm">
        <h3 class="text-base font-bold text-forest-900">数据备份与恢复</h3>
        <p class="mt-1 text-xs leading-relaxed text-canvas-muted">
          系统每次保存都会在一体机 `data/backups/` 目录自动保留历史版本；你也可以随时手动导出备份文件留存。
        </p>
        <div class="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            class="flex items-center justify-center gap-2 rounded-xl border border-forest-600 bg-forest-50 px-4 py-2.5 text-sm font-bold text-forest-800"
            @click="handleExport"
          >
            <Download class="h-4 w-4" />
            <span>导出全部文字配置备份 (.json)</span>
          </button>

          <label class="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-canvas-border bg-canvas-base px-4 py-2.5 text-sm font-bold text-canvas-ink">
            <Upload class="h-4 w-4" />
            <span>从备份文件恢复数据</span>
            <input type="file" accept="application/json,.json" class="hidden" @change="handleImport" />
          </label>

          <button
            type="button"
            class="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700"
            @click="handleResetSeed"
          >
            <RotateCcw class="h-4 w-4" />
            <span>重置为初始默认示例数据</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
