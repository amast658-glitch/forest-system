<script setup lang="ts">
import { ChevronLeft, ChevronRight, X } from 'lucide-vue-next'

const props = defineProps<{
  images: string[]
  currentIndex: number
}>()

const emit = defineEmits<{
  close: []
  change: [index: number]
}>()

function prev() {
  const next = (props.currentIndex - 1 + props.images.length) % props.images.length
  emit('change', next)
}

function next() {
  const nextIdx = (props.currentIndex + 1) % props.images.length
  emit('change', nextIdx)
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-forest-900/90 p-6"
    @click.self="emit('close')"
  >
    <button
      type="button"
      class="touch-press absolute right-6 top-6 flex h-14 w-14 items-center justify-center rounded-full bg-white text-forest-900 shadow-lg"
      aria-label="关闭大图"
      @click="emit('close')"
    >
      <X class="h-7 w-7" />
    </button>

    <div class="relative flex max-h-[82vh] w-full max-w-6xl items-center justify-center">
      <button
        v-if="images.length > 1"
        type="button"
        class="touch-press mr-4 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/95 text-forest-900 shadow-lg"
        aria-label="上一张"
        @click="prev"
      >
        <ChevronLeft class="h-8 w-8" />
      </button>

      <img
        :src="images[currentIndex]"
        alt="现场大图"
        class="max-h-[80vh] max-w-full rounded-2xl border-4 border-white bg-white object-contain shadow-2xl"
      />

      <button
        v-if="images.length > 1"
        type="button"
        class="touch-press ml-4 flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/95 text-forest-900 shadow-lg"
        aria-label="下一张"
        @click="next"
      >
        <ChevronRight class="h-8 w-8" />
      </button>
    </div>

    <div class="mt-4 flex items-center gap-4">
      <span class="rounded-full bg-white/95 px-5 py-2 text-base font-semibold text-forest-900 tabular-nums">
        {{ currentIndex + 1 }} / {{ images.length }}
      </span>
      <button
        type="button"
        class="touch-press rounded-full bg-pine-500 px-6 py-2 text-base font-semibold text-white shadow"
        @click="emit('close')"
      >
        轻触关闭大图
      </button>
    </div>
  </div>
</template>
