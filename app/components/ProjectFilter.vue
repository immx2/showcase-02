<script setup lang="ts">
import type { Project } from '~/composables/useDashboard'

const model = defineModel<Project>({ default: 'all' })

const options: { value: Project; label: string }[] = [
  { value: 'all',   label: 'all' },
  { value: 'infra', label: 'infra' },
  { value: 'web',   label: 'web' },
  { value: 'data',  label: 'data' },
]
</script>

<template>
  <BaseSegmented v-model="model" :options="options" label="Filter by project" />
</template>
