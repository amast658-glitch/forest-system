<script setup lang="ts">
import { ref } from 'vue'
import { ImagePlus, Pencil, Pin, Plus, Save, Trash2, X } from 'lucide-vue-next'
import type { KioskContent, UpdateItem } from '../../types/content'
import { saveUpdates, uploadImage } from '../../api/client'
import { compressImageFile, formatBytes } from '../../utils/imageCompress'
import { cloneData } from '../../utils/clone'

const props = defineProps<{
  content: KioskContent
}>()

const emit = defineEmits<{
  updated: [data: KioskContent]
  notify: [msg: string, type?: 'success' | 'error']
}>()

const presetCategories = ['巡林动态', '防火宣传', '政策通知', '专项行动', '造林绿化', '科普宣教']
const editing = ref<UpdateItem | null>(null)
const isNew = ref(false)
const saving = ref(false)
const uploading = ref(false)
const compressTip = ref('')

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function startCreate() {
  isNew.value = true
  compressTip.value = ''
  editing.value = {
    id: `upd-${Date.now()}`,
    title: '',
    category: '巡林动态',
    date: todayStr(),
    author: '城东街道林业站',
    pinned: false,
    summary: '',
    content: '',
    coverImage: '/seed-images/patrol-trail.svg',
    images: [],
  }
}

function startEdit(item: UpdateItem) {
  isNew.value = false
  compressTip.value = ''
  editing.value = cloneData(item)
}

async function handleImagePick(event: Event) {
  const input = event.target as HTMLInputElement
  const files = input.files
  if (!files || files.length === 0 || !editing.value) return

  uploading.value = true
  compressTip.value = ''
  try {
    const tips: string[] = []
    for (const file of Array.from(files)) {
      const compressed = await compressImageFile(file)
      const uploaded = await uploadImage(compressed.dataUrl, compressed.filename)
      editing.value.images.push(uploaded.url)
      if (!editing.value.coverImage || editing.value.coverImage.startsWith('/seed-images/')) {
        editing.value.coverImage = uploaded.url
      }
      tips.push(
        `${file.name}（${formatBytes(compressed.originalBytes)} → ${formatBytes(uploaded.sizeBytes)}）`
      )
    }
    compressTip.value = `已自动压缩上传：${tips.join('；')}`
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '图片上传失败', 'error')
  } finally {
    uploading.value = false
    input.value = ''
  }
}

function removeImage(idx: number) {
  if (!editing.value) return
  const [removed] = editing.value.images.splice(idx, 1)
  if (editing.value.coverImage === removed) {
    editing.value.coverImage = editing.value.images[0] || '/seed-images/patrol-trail.svg'
  }
}

function setAsCover(url: string) {
  if (!editing.value) return
  editing.value.coverImage = url
}

async function submitEdit() {
  if (!editing.value) return
  if (!editing.value.title.trim()) {
    emit('notify', '请填写动态标题', 'error')
    return
  }
  if (!editing.value.content.trim()) {
    emit('notify', '请填写动态正文内容', 'error')
    return
  }

  const record = cloneData(editing.value)
  record.title = record.title.trim()
  record.summary =
    record.summary.trim() || record.content.replace(/\s+/g, ' ').trim().slice(0, 72)

  saving.value = true
  try {
    const list = cloneData(props.content.updates)
    if (isNew.value) {
      list.unshift(record)
    } else {
      const idx = list.findIndex((x) => x.id === record.id)
      if (idx >= 0) list[idx] = record
      else list.unshift(record)
    }
    const next = await saveUpdates(list)
    emit('updated', next)
    emit('notify', isNew.value ? '新动态已发布，一体机将自动同步显示！' : '动态修改已保存！')
    editing.value = null
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '保存失败', 'error')
  } finally {
    saving.value = false
  }
}

async function togglePin(item: UpdateItem) {
  const list = structuredClone(props.content.updates)
  const target = list.find((x) => x.id === item.id)
  if (!target) return
  target.pinned = !target.pinned
  try {
    const next = await saveUpdates(list)
    emit('updated', next)
    emit('notify', target.pinned ? '已设为置顶动态' : '已取消置顶')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '操作失败', 'error')
  }
}

async function deleteItem(item: UpdateItem) {
  if (!window.confirm(`确定要删除动态「${item.title}」吗？删除后一体机将不再显示该条目。`)) {
    return
  }
  try {
    const list = props.content.updates.filter((x) => x.id !== item.id)
    const next = await saveUpdates(list)
    emit('updated', next)
    emit('notify', '已删除该条工作动态')
  } catch (err) {
    emit('notify', err instanceof Error ? err.message : '删除失败', 'error')
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- 顶部操作栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-5 shadow-sm">
      <div>
        <h2 class="text-xl font-bold text-forest-900">工作动态发布与管理</h2>
        <p class="mt-0.5 text-sm text-canvas-muted">
          像发朋友圈一样发布最新巡林动态、防火宣传与通知；照片会自动压缩，不占一体机空间。
        </p>
      </div>
      <button
        type="button"
        class="flex items-center gap-2 rounded-xl bg-forest-700 px-5 py-3 text-base font-bold text-white shadow hover:bg-forest-800"
        @click="startCreate"
      >
        <Plus class="h-5 w-5" />
        <span>发布新动态</span>
      </button>
    </div>

    <!-- 动态编辑表单 -->
    <div
      v-if="editing"
      class="rounded-2xl border-2 border-forest-300 bg-white p-6 shadow-md"
    >
      <div class="mb-5 flex items-center justify-between border-b border-canvas-border pb-3">
        <h3 class="text-lg font-bold text-forest-900">
          {{ isNew ? '发布新的工作动态' : '编辑工作动态' }}
        </h3>
        <button
          type="button"
          class="flex h-9 w-9 items-center justify-center rounded-lg border border-canvas-border text-canvas-muted hover:bg-canvas-base"
          @click="editing = null"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div class="md:col-span-2">
          <label class="mb-1.5 block text-sm font-bold text-canvas-ink">动态标题 *</label>
          <input
            v-model="editing.title"
            type="text"
            placeholder="例如：城东街道林长办开展春季森林防灭火宣传活动"
            class="w-full rounded-xl border border-canvas-border px-4 py-2.5 text-base focus:border-forest-600 focus:outline-none"
          />
        </div>

        <div>
          <label class="mb-1.5 block text-sm font-bold text-canvas-ink">动态分类</label>
          <select
            v-model="editing.category"
            class="w-full rounded-xl border border-canvas-border bg-white px-4 py-2.5 text-base focus:border-forest-600 focus:outline-none"
          >
            <option v-for="c in presetCategories" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="mb-1.5 block text-sm font-bold text-canvas-ink">发布日期</label>
            <input
              v-model="editing.date"
              type="date"
              class="w-full rounded-xl border border-canvas-border px-3 py-2.5 text-base focus:border-forest-600 focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-bold text-canvas-ink">发布部门/人员</label>
            <input
              v-model="editing.author"
              type="text"
              placeholder="城东街道林业站"
              class="w-full rounded-xl border border-canvas-border px-3 py-2.5 text-base focus:border-forest-600 focus:outline-none"
            />
          </div>
        </div>

        <div class="md:col-span-2">
          <label class="mb-1.5 block text-sm font-bold text-canvas-ink">
            列表摘要 <span class="font-normal text-canvas-muted">（选填，留空将自动截取正文前 70 字）</span>
          </label>
          <input
            v-model="editing.summary"
            type="text"
            placeholder="一句话概括动态重点，显示在卡片列表上"
            class="w-full rounded-xl border border-canvas-border px-4 py-2.5 text-base focus:border-forest-600 focus:outline-none"
          />
        </div>

        <div class="md:col-span-2">
          <label class="mb-1.5 block text-sm font-bold text-canvas-ink">正文内容 *</label>
          <textarea
            v-model="editing.content"
            rows="6"
            placeholder="输入工作动态详细内容，回车换行分段..."
            class="w-full rounded-xl border border-canvas-border px-4 py-3 text-base leading-relaxed focus:border-forest-600 focus:outline-none"
          />
        </div>

        <!-- 照片上传（带自动压缩） -->
        <div class="md:col-span-2">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label class="text-sm font-bold text-canvas-ink">
              现场照片配图 <span class="font-normal text-canvas-muted">（支持手机直接选多张照片，系统自动压缩）</span>
            </label>
            <label class="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-forest-600 bg-forest-50 px-4 py-2 text-sm font-bold text-forest-700 hover:bg-forest-100">
              <ImagePlus class="h-4 w-4" />
              <span>{{ uploading ? '正在自动压缩上传...' : '选择/拍摄照片上传' }}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                class="hidden"
                :disabled="uploading"
                @change="handleImagePick"
              />
            </label>
          </div>

          <p v-if="compressTip" class="mb-2 rounded-lg bg-forest-50 px-3 py-2 text-xs font-medium text-forest-700">
            {{ compressTip }}
          </p>

          <div v-if="editing.images.length > 0" class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div
              v-for="(img, idx) in editing.images"
              :key="img + idx"
              class="relative overflow-hidden rounded-xl border-2 bg-canvas-base"
              :class="editing.coverImage === img ? 'border-forest-600' : 'border-canvas-border'"
            >
              <img :src="img" alt="配图预览" class="h-28 w-full object-cover" />
              <div class="flex items-center justify-between bg-white px-2 py-1.5 text-xs">
                <button
                  type="button"
                  class="font-bold"
                  :class="editing.coverImage === img ? 'text-forest-700' : 'text-canvas-muted hover:text-forest-700'"
                  @click="setAsCover(img)"
                >
                  {{ editing.coverImage === img ? '★ 当前封面' : '设为封面' }}
                </button>
                <button
                  type="button"
                  class="text-red-600 hover:underline"
                  @click="removeImage(idx)"
                >
                  移除
                </button>
              </div>
            </div>
          </div>
          <p v-else class="rounded-xl border border-dashed border-canvas-border bg-canvas-base/60 p-4 text-center text-sm text-canvas-muted">
            暂未上传现场图，将自动使用系统自带的林业生态插画作为封面
          </p>
        </div>

        <div class="flex items-center gap-3 md:col-span-2">
          <input
            id="pin-checkbox"
            v-model="editing.pinned"
            type="checkbox"
            class="h-5 w-5 rounded border-canvas-border accent-forest-700"
          />
          <label for="pin-checkbox" class="text-sm font-bold text-canvas-ink">
            设为置顶动态（优先显示在首页和大屏列表最前面）
          </label>
        </div>
      </div>

      <div class="mt-6 flex items-center justify-end gap-3 border-t border-canvas-border pt-4">
        <button
          type="button"
          class="rounded-xl border border-canvas-border px-5 py-2.5 text-sm font-bold text-canvas-muted"
          @click="editing = null"
        >
          取消
        </button>
        <button
          type="button"
          :disabled="saving || uploading"
          class="flex items-center gap-2 rounded-xl bg-forest-700 px-6 py-2.5 text-base font-bold text-white shadow hover:bg-forest-800 disabled:opacity-50"
          @click="submitEdit"
        >
          <Save class="h-4 w-4" />
          <span>{{ saving ? '正在保存...' : '保存并发布到大屏' }}</span>
        </button>
      </div>
    </div>

    <!-- 已发布动态列表 -->
    <div class="space-y-3">
      <div
        v-for="item in content.updates"
        :key="item.id"
        class="flex flex-col justify-between gap-4 rounded-2xl border border-canvas-border bg-white p-4 shadow-sm sm:flex-row sm:items-center"
      >
        <div class="flex min-w-0 items-center gap-4">
          <img
            :src="item.coverImage || '/seed-images/patrol-trail.svg'"
            alt="封面"
            class="h-20 w-28 shrink-0 rounded-xl border border-canvas-border object-cover"
          />
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span
                v-if="item.pinned"
                class="rounded bg-pine-500 px-2 py-0.5 text-xs font-bold text-white"
              >
                置顶
              </span>
              <span class="rounded bg-forest-100 px-2 py-0.5 text-xs font-bold text-forest-700">
                {{ item.category }}
              </span>
              <span class="text-xs text-canvas-muted tabular-nums">{{ item.date }} · {{ item.author }}</span>
            </div>
            <h3 class="mt-1 truncate text-base font-bold text-forest-900">{{ item.title }}</h3>
            <p class="mt-0.5 line-clamp-1 text-sm text-canvas-muted">{{ item.summary }}</p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-canvas-border px-3 py-2 text-xs font-bold text-canvas-ink hover:bg-canvas-base"
            @click="togglePin(item)"
          >
            <Pin class="h-3.5 w-3.5" />
            <span>{{ item.pinned ? '取消置顶' : '置顶' }}</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-forest-300 bg-forest-50 px-3.5 py-2 text-xs font-bold text-forest-800 hover:bg-forest-100"
            @click="startEdit(item)"
          >
            <Pencil class="h-3.5 w-3.5" />
            <span>编辑</span>
          </button>
          <button
            type="button"
            class="flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
            @click="deleteItem(item)"
          >
            <Trash2 class="h-3.5 w-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
