<script setup lang="ts">
import type { ChartStyle, Density, LiveIntervalMs } from '~/composables/useSettings'

const { settings, update, isOpen, close, toggle } = useSettings()
const { isLive, toggleLive } = useDashboard()
const colorMode = useColorMode()
const dialogRef = ref<HTMLElement>()

// "," toggles settings, unless the user is typing somewhere.
useEventListener('keydown', (e: KeyboardEvent) => {
  const el = document.activeElement as HTMLElement | null
  const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
  if (e.key === ',' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault()
    toggle()
  }
  else if (e.key === 'Escape' && isOpen.value) {
    close()
  }
})

watch(isOpen, async (open) => {
  if (!open) return
  await nextTick()
  dialogRef.value?.focus()
})

// Binds to the *resolved* mode so a system default shows as light or dark,
// and the first pick pins an explicit preference.
const theme = computed<'light' | 'dark'>({
  get: () => (colorMode.value === 'dark' ? 'dark' : 'light'),
  set: (v) => { colorMode.preference = v },
})

const density = computed<Density>({
  get: () => settings.value.density,
  set: v => update({ density: v }),
})

const chartStyle = computed<ChartStyle>({
  get: () => settings.value.chartStyle,
  set: v => update({ chartStyle: v }),
})

const reduceMotion = computed<boolean>({
  get: () => settings.value.reduceMotion,
  set: v => update({ reduceMotion: v }),
})

const liveInterval = computed<LiveIntervalMs>({
  get: () => settings.value.liveIntervalMs,
  set: (v) => {
    update({ liveIntervalMs: v })
    // Restart the running timer so the new cadence applies immediately.
    if (isLive.value) { toggleLive(); toggleLive() }
  },
})

const THEME_OPTIONS = [
  { value: 'light' as const, label: 'Light' },
  { value: 'dark' as const,  label: 'Dark' },
]
const DENSITY_OPTIONS = [
  { value: 'comfortable' as const, label: 'Comfortable' },
  { value: 'compact' as const,     label: 'Compact' },
]
const CHART_STYLE_OPTIONS = [
  { value: 'classic' as const,   label: 'Classic' },
  { value: 'immersive' as const, label: 'Immersive' },
]
const MOTION_OPTIONS = [
  { value: false, label: 'Full' },
  { value: true,  label: 'Reduced' },
]
const INTERVAL_OPTIONS = [
  { value: 1000 as const, label: '1s' },
  { value: 3000 as const, label: '3s' },
  { value: 5000 as const, label: '5s' },
]
</script>

<template>
  <Teleport to="body">
    <BaseScrim :open="isOpen" @close="close" />
    <div class="settings-positioner">
      <Transition name="settings">
        <div
          v-if="isOpen"
          ref="dialogRef"
          class="settings-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
          tabindex="-1"
        >
          <header class="settings-header">
            <h2 class="settings-title">Settings</h2>
            <TooltipTrigger content="Close (Esc)">
              <button type="button" class="settings-close" aria-label="Close settings" @click="close">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                </svg>
              </button>
            </TooltipTrigger>
          </header>

          <div class="settings-body">
            <section class="settings-section">
              <h3 class="section-label">Appearance</h3>
              <div class="setting-group">
                <div class="setting-row">
                  <div class="setting-text">
                    <span class="setting-name">Theme</span>
                    <span class="setting-desc">Starts from your system preference</span>
                  </div>
                  <BaseSegmented v-model="theme" :options="THEME_OPTIONS" label="Theme" />
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <span class="setting-name">Table density</span>
                    <span class="setting-desc">Row height in instance and volume tables</span>
                  </div>
                  <BaseSegmented v-model="density" :options="DENSITY_OPTIONS" label="Table density" />
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <span class="setting-name">Chart style</span>
                    <span class="setting-desc">Immersive tilts bar and donut charts until hover</span>
                  </div>
                  <BaseSegmented v-model="chartStyle" :options="CHART_STYLE_OPTIONS" label="Chart style" />
                </div>

                <div class="setting-row">
                  <div class="setting-text">
                    <span class="setting-name">Motion</span>
                    <span class="setting-desc">Reduced skips chart morphs and entrances</span>
                  </div>
                  <BaseSegmented v-model="reduceMotion" :options="MOTION_OPTIONS" label="Motion" />
                </div>
              </div>
            </section>

            <section class="settings-section">
              <h3 class="section-label">Data</h3>
              <div class="setting-group">
                <div class="setting-row">
                  <div class="setting-text">
                    <span class="setting-name">Live refresh</span>
                    <span class="setting-desc">How often live mode pulls a new sample</span>
                  </div>
                  <BaseSegmented v-model="liveInterval" :options="INTERVAL_OPTIONS" label="Live refresh interval" />
                </div>
              </div>
            </section>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<style scoped>
.settings-positioner {
  position: fixed;
  inset: 0;
  top: var(--portfolio-nav-height, 32px);
  z-index: var(--z-panel);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh var(--space-4) 0;
  pointer-events: none;
}

.settings-modal {
  pointer-events: auto;
  width: 100%;
  max-width: 540px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
  outline: none;
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-5) var(--space-4) var(--space-2) var(--space-6);
}

.settings-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--color-text);
}

.settings-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background var(--motion-interactive), color var(--motion-interactive);
}

.settings-close:hover {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.settings-close:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

.settings-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-height: 64vh;
  overflow-y: auto;
  padding: var(--space-3) var(--space-6) var(--space-6);
}

.section-label {
  margin: 0 0 var(--space-2);
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text-muted);
}

/* One inset panel per section, rows split by hairlines */
.setting-group {
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background: var(--color-table-row);
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
}

.setting-row + .setting-row {
  border-top: 1px solid var(--color-border-subtle);
}

.setting-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.setting-name {
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
}

.setting-desc {
  font-size: var(--text-xs);
  line-height: 1.4;
  color: var(--color-text-muted);
}

/* Equal-width controls so both edges line up down the column */
.setting-row :deep(.segmented) {
  width: 196px;
  flex-shrink: 0;
}

.setting-row :deep(.segmented button) {
  min-width: 0;
  padding: 0 var(--space-1);
}

@media (width <= 480px) {
  .setting-row {
    flex-direction: column;
    align-items: stretch;
  }

  .setting-row :deep(.segmented) { width: 100%; }
}
</style>
