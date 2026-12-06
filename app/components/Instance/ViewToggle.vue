<script setup lang="ts">
const { instancesView } = useInstancesView()

const options = [
  { value: 'table' as const, label: 'Table' },
  { value: 'rack' as const,  label: 'Rack' },
]
</script>

<template>
  <BaseSegmented v-model="instancesView" :options="options" label="View mode" title="Switch view (R)">
    <template #default="{ option }">
      <svg v-if="option.value === 'table'" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <rect x="1" y="2" width="10" height="2" rx="0.5" fill="currentColor"/>
        <rect x="1" y="5" width="10" height="2" rx="0.5" fill="currentColor"/>
        <rect x="1" y="8" width="10" height="2" rx="0.5" fill="currentColor"/>
      </svg>
      <svg v-else width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <rect x="1" y="1" width="10" height="4" rx="1" stroke="currentColor" stroke-width="1.2"/>
        <rect x="1" y="7" width="10" height="4" rx="1" stroke="currentColor" stroke-width="1.2"/>
        <rect x="2.5" y="2.5" width="2" height="1" rx="0.3" fill="currentColor"/>
        <rect x="2.5" y="8.5" width="2" height="1" rx="0.3" fill="currentColor"/>
      </svg>
      {{ option.label }}
    </template>
  </BaseSegmented>
</template>
