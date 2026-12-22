<script setup>
import NavBar from './components/NavBar.vue'
import { auth } from './auth'
</script>

<template>
  <div class="flex min-h-screen flex-col bg-white text-slate-800">
    <NavBar v-if="auth.user" />
    <main class="min-w-0 flex-1">
      <div :class="auth.user ? 'mx-auto max-w-7xl px-4 py-5' : ''">
        <router-view />
      </div>
    </main>
  </div>
</template>