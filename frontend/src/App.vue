<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watchEffect } from 'vue'
import KioskView from './views/KioskView.vue'
import AdminView from './views/AdminView.vue'

const currentPath = ref(window.location.pathname)

function navigate(path: string) {
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path)
  }
  currentPath.value = path
}

function handlePopState() {
  currentPath.value = window.location.pathname
}

const isAdminRoute = computed(() => currentPath.value.startsWith('/admin'))

watchEffect(() => {
  if (isAdminRoute.value) {
    document.body.classList.remove('kiosk-mode')
    document.title = '内容发布与管理后台 · 城东街道林业站'
  } else {
    document.body.classList.add('kiosk-mode')
    document.title = '城东街道林业站 · 生态护林智慧公开服务平台'
  }
})

onMounted(() => {
  window.addEventListener('popstate', handlePopState)
})

onUnmounted(() => {
  window.removeEventListener('popstate', handlePopState)
})
</script>

<template>
  <AdminView v-if="isAdminRoute" @open-kiosk="navigate('/')" />
  <KioskView v-else @open-admin="navigate('/admin')" />
</template>
