<script setup lang="ts">
defineProps<{
  size?: number
}>()
</script>

<template>
  <svg
    :width="size || 48"
    :height="size || 48"
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    class="shrink-0"
  >
    <circle cx="32" cy="32" r="30" fill="#185a3b" />
    <circle cx="32" cy="32" r="26.5" stroke="#eab966" stroke-width="2" stroke-opacity="0.88" />
    <!-- 旭日 -->
    <circle cx="43" cy="21" r="5" fill="#f6cf78" />
    <!-- 层叠苍松 -->
    <path d="M32 14 L21 31 H27 L18 44 H46 L37 31 H43 Z" fill="#ffffff" />
    <rect x="30" y="43" width="4" height="7" rx="1" fill="#eab966" />
    <!-- 底部青山水纹 -->
    <path d="M14 48 Q24 43 32 47 T50 47" stroke="#7dc09a" stroke-width="2.5" stroke-linecap="round" />
  </svg>
</template>
