<script setup lang="ts">
const { open: openSettings } = useSettings()
const { open: openPalette, openWith: openPaletteWith } = useCommandPalette()
const { close: closeSidebar } = useSidebar()
const { addToast } = useToast()

const isOpen = ref(false)
const rootRef = ref<HTMLElement>()
const triggerRef = ref<HTMLButtonElement>()
const menuRef = ref<HTMLElement>()

function close(returnFocus = false) {
  isOpen.value = false
  if (returnFocus) triggerRef.value?.focus()
}

async function toggle() {
  isOpen.value = !isOpen.value
  if (!isOpen.value) return
  await nextTick()
  menuRef.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
}

onClickOutside(rootRef, () => close())

function onMenuKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    close(true)
    return
  }
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const items = [...(menuRef.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
  const i = items.indexOf(document.activeElement as HTMLElement)
  const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length
  items[next]?.focus()
}

function run(action: () => void) {
  close()
  closeSidebar()
  action()
}

const items = [
  { id: 'settings',  label: 'Settings',           kbd: ',',  action: () => openSettings() },
  { id: 'palette',   label: 'Command palette',    kbd: '⌘K', action: () => openPalette() },
  { id: 'shortcuts', label: 'Keyboard shortcuts', kbd: '?',  action: () => openPaletteWith('?') },
]
</script>

<template>
  <div ref="rootRef" class="user-menu">
    <Transition name="menu">
      <div
        v-if="isOpen"
        ref="menuRef"
        class="menu"
        role="menu"
        aria-label="Account"
        @keydown="onMenuKeydown"
      >
        <div class="menu-head">
          <span class="avatar avatar-lg" aria-hidden="true">A</span>
          <div class="menu-who">
            <span class="menu-name">admin</span>
            <span class="menu-email">admin@oxide</span>
          </div>
        </div>

        <div class="menu-group">
          <button
            v-for="item in items"
            :key="item.id"
            class="menu-item"
            role="menuitem"
            @click="run(item.action)"
          >
            <svg v-if="item.id === 'settings'" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M1.5 4h6M11 4h1.5M1.5 10H3M6.5 10h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
              <circle cx="9.25" cy="4" r="1.75" stroke="currentColor" stroke-width="1.2"/>
              <circle cx="4.75" cy="10" r="1.75" stroke="currentColor" stroke-width="1.2"/>
            </svg>
            <svg v-else-if="item.id === 'palette'" width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M2 3.5l3.5 3.5L2 10.5M7 11h5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <svg v-else width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <rect x="1" y="3" width="12" height="8" rx="1.5" stroke="currentColor" stroke-width="1.2"/>
              <path d="M3.5 6h.01M5.75 6h.01M8 6h.01M10.25 6h.01M4.5 8.5h5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
            </svg>
            <span class="menu-label">{{ item.label }}</span>
            <kbd>{{ item.kbd }}</kbd>
          </button>
        </div>

        <div class="menu-group">
          <button
            class="menu-item menu-item-danger"
            role="menuitem"
            @click="run(() => addToast('Signed out (demo only)', 'info'))"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M5.5 2H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2.5M9 4.5L11.5 7 9 9.5M11.5 7H5.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="menu-label">Sign out</span>
          </button>
        </div>
      </div>
    </Transition>

    <button
      ref="triggerRef"
      class="user-btn"
      :class="{ open: isOpen }"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      aria-label="Account menu"
      @click="toggle"
    >
      <span class="avatar" aria-hidden="true">
        A
        <span class="presence" />
      </span>
      <span class="user-text">
        <span class="user-name">admin</span>
        <span class="user-role">silo admin</span>
      </span>
      <svg class="chevron" width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <path d="M2.5 6.25L5 8.75l2.5-2.5M2.5 3.75L5 1.25l2.5 2.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
  </div>
</template>

<style scoped>
.user-menu {
  position: relative;
}

/* ── Trigger ──────────────────────────────────────────────── */

.user-btn {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  height: 44px;
  padding: 0 var(--space-3) 0 var(--space-2);
  border: 1px solid transparent;
  border-radius: var(--radius-lg);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background var(--motion-interactive), color var(--motion-interactive), border-color var(--motion-interactive);
}

.user-btn:hover,
.user-btn.open {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.user-btn.open { border-color: var(--color-border); }

.user-btn:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

.avatar {
  position: relative;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-accent), color-mix(in oklch, var(--color-accent) 55%, var(--color-bg)));
  color: var(--color-bg);
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-lg {
  width: 36px;
  height: 36px;
  font-size: 15px;
}

.presence {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-status-running);
  border: 2px solid var(--color-surface);
}

.user-btn:hover .presence,
.user-btn.open .presence { border-color: var(--color-surface-2); }

.user-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  flex: 1;
  min-width: 0;
}

.user-name {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
}

.user-role {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-text-muted);
}

.chevron {
  flex-shrink: 0;
  opacity: 0.7;
}

/* ── Menu ─────────────────────────────────────────────────── */

.menu {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + var(--space-2));
  transform-origin: bottom center;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg), 0 0 0 1px var(--color-border-subtle);
  padding: var(--space-1);
  z-index: var(--z-chrome);
}

.menu-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
}

.menu-who {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.menu-name {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}

.menu-email {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-group {
  padding: var(--space-1) 0;
  border-top: 1px solid var(--color-border-subtle);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  height: 30px;
  padding: 0 var(--space-2);
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  text-align: left;
  cursor: pointer;
  transition: background var(--motion-interactive), color var(--motion-interactive);
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--color-surface-2);
  color: var(--color-text);
  outline: none;
}

.menu-item-danger:hover,
.menu-item-danger:focus-visible {
  color: var(--color-negative);
}

.menu-label { flex: 1; }

.menu-item kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 4px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  line-height: 1.4;
}
</style>
