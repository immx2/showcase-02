<script setup lang="ts">
import type { TooltipContent } from '~/composables/useTooltip'

const props = defineProps<{
  content: TooltipContent
  delay?: number
}>()

const { onMouseenter, onMouseleave } = useTooltipTrigger(() => props.content, () => props.delay)

// Removed while hovered (e.g. a close button): no mouseleave fires, so hide here
onBeforeUnmount(onMouseleave)
</script>

<template>
  <div class="tt-wrap" @mouseenter="onMouseenter" @mouseleave="onMouseleave">
    <slot />
  </div>
</template>

<style scoped>
.tt-wrap {
  display: inline-flex;
}
</style>
