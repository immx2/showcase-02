<script setup lang="ts">
const { state, close } = useAppDrawer()
// A linked drawer opens after hydration; the teleported panel is not server-rendered
const isMounted = useIsMounted()

const drawerLabel = computed(() => {
  if (!state.value) return ''
  return state.value.type === 'instance'
    ? `Instance details: ${state.value.item.name}`
    : `Volume: ${state.value.item.name}`
})

const headerStatus = computed(() => {
  if (!state.value) return 'stopped' as const
  return state.value.type === 'instance'
    ? state.value.item.state
    : stateToStatus(state.value.item.state)
})
</script>

<template>
  <BaseDrawer :open="isMounted && !!state" :label="drawerLabel" @close="close()">
    <template v-if="isMounted && state">
      <BaseDrawerHeader
        :title="state.item.name"
        :status="headerStatus"
        :project="state.item.project"
        @close="close()"
      />
      <InstanceDrawerContent v-if="state.type === 'instance'" :key="state.item.id" :item="state.item" />
      <StorageDrawerContent  v-else-if="state.type === 'volume'" :item="state.item" />
    </template>
  </BaseDrawer>
</template>
