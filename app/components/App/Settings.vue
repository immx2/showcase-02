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
    <BaseScrim :open="isOpen" blur @close="close" />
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
            <kbd class="esc-badge" @click="close">Esc</kbd>
          </header>

          <div class="settings-body">
            <section class="settings-section">
              <h3 class="section-label">Appearance</h3>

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
            </section>

            <section class="settings-section">
              <h3 class="section-label">Data</h3>

              <div class="setting-row">
                <div class="setting-text">
                  <span class="setting-name">Live refresh</span>
                  <span class="setting-desc">How often live mode pulls a new sample</span>
                </div>
                <BaseSegmented v-model="liveInterval" :options="INTERVAL_OPTIONS" label="Live refresh interval" />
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
  padding: 15vh var(--space-4) 0;
  pointer-events: none;
}

.settings-modal {
  pointer-events: auto;
  width: 100%;
  max-width: 520px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg), 0 0 0 1px var(--color-border-subtle);
  overflow: hidden;
  outline: none;
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.settings-title {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
}

.esc-badge {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 2px 6px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text-muted);
  background: var(--color-surface-2);
  cursor: pointer;
  user-select: none;
}

.settings-body {
  max-height: 60vh;
  overflow-y: auto;
  padding: var(--space-2) 0;
}

.settings-section { padding: var(--space-2) 0; }

.settings-section + .settings-section {
  border-top: 1px solid var(--color-border-subtle);
}

.section-label {
  margin: 0;
  padding: var(--space-1) var(--space-4);
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  padding: var(--space-3) var(--space-4);
}

.setting-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.setting-name {
  font-size: var(--text-sm);
  color: var(--color-text);
}

.setting-desc {
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}

@media (width <= 480px) {
  .setting-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
