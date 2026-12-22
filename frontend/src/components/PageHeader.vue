<script setup>
defineProps({
  eyebrow: { type: String, default: '' },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  compact: { type: Boolean, default: true },
})
</script>

<template>
  <section class="mb-5 border-b border-slate-200 pb-4" :class="compact ? '' : 'pt-2'">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p v-if="eyebrow" class="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-700">
          {{ eyebrow }}
        </p>
        <h1 class="font-semibold text-[#0b2a5b]" :class="compact ? 'text-xl' : 'text-2xl'">
          {{ title }}
        </h1>
        <p v-if="text" class="mt-1 max-w-2xl text-sm text-slate-500">{{ text }}</p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </section>
</template>

<style scoped>
:deep(.btn-light) {
  border-color: #cbd5e1;
  background: #fff;
}
</style>