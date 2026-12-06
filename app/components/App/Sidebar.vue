<script setup lang="ts">
import { instances, volumes } from '~/data/analytics'

const { open: openPalette } = useCommandPalette()
const { isOpen, close } = useSidebar()

useEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isOpen.value) close()
})
</script>

<template>
  <aside :class="['sidebar', { 'sidebar-open': isOpen }]">
    <!-- Header: brand + search -->
    <div class="sidebar-header">
      <div class="sidebar-header-top">
        <span class="brand">
          <span class="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
              <path d="M8 1.5l6 3-6 3-6-3 6-3z" fill="currentColor"/>
              <path d="M2 8l6 3 6-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M2 11.25l6 3 6-3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/>
            </svg>
          </span>
          <span class="brand-text">
            <span class="brand-name">console</span>
            <span class="brand-sub">oxide-inspired</span>
          </span>
        </span>
        <button class="sidebar-close" aria-label="Close navigation" @click="close">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <line x1="1" y1="1" x2="11" y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            <line x1="11" y1="1" x2="1"  y2="11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <button class="cmd-hint" aria-label="Open command palette" @click="openPalette">
        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="4.5" stroke="currentColor" stroke-width="1.4"/>
          <line x1="9.5" y1="9.5" x2="13" y2="13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
        </svg>
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>
    </div>

    <!-- Nav items -->
    <nav class="sidebar-nav" aria-label="Main navigation">
      <NuxtLink to="/" class="nav-item">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <rect x="1" y="1" width="5" height="5" rx="1" fill="currentColor" opacity="0.8"/>
          <rect x="8" y="1" width="5" height="5" rx="1" fill="currentColor" opacity="0.8"/>
          <rect x="1" y="8" width="5" height="5" rx="1" fill="currentColor" opacity="0.8"/>
          <rect x="8" y="8" width="5" height="5" rx="1" fill="currentColor" opacity="0.8"/>
        </svg>
        <span class="nav-label">Overview</span>
      </NuxtLink>
      <NuxtLink to="/instances" class="nav-item">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <rect x="1" y="1.5" width="12" height="3.5" rx="1" stroke="currentColor" stroke-width="1.2"/>
          <rect x="1" y="9" width="12" height="3.5" rx="1" stroke="currentColor" stroke-width="1.2"/>
          <rect x="2.5" y="3" width="1.5" height="1" rx="0.3" fill="currentColor"/>
          <rect x="2.5" y="10.5" width="1.5" height="1" rx="0.3" fill="currentColor"/>
        </svg>
        <span class="nav-label">Instances</span>
        <span class="nav-count">{{ instances.length }}</span>
      </NuxtLink>
      <NuxtLink to="/storage" class="nav-item">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
          <ellipse cx="7" cy="3.5" rx="5" ry="1.6" stroke="currentColor" stroke-width="1.2"/>
          <path d="M2 3.5 L2 10 A5 1.6 0 0 0 12 10 L12 3.5" stroke="currentColor" stroke-width="1.2"/>
        </svg>
        <span class="nav-label">Storage</span>
        <span class="nav-count">{{ volumes.length }}</span>
      </NuxtLink>
    </nav>

    <div class="sidebar-spacer" aria-hidden="true" />

    <!-- Footer: account menu (settings, shortcuts, sign out) -->
    <div class="sidebar-footer">
      <AppUserMenu />
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  width: var(--sidebar-width);
  flex-shrink: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  border-right: 1px solid var(--color-border);
  overflow-y: auto;
}

/* ── Mobile drawer ───────────────────────────────────────── */

.sidebar-header-top {
  display: block;

  /* Full-bleed divider between brand and search (header padding is --space-3) */
  margin-inline: calc(-1 * var(--space-3));
  padding: 0 var(--space-3) var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
}
.sidebar-close { display: none; }

@media (width <= 768px) {
  .sidebar {
    position: fixed;
    top: var(--portfolio-nav-height, 32px);
    left: 0;
    bottom: 0;
    height: calc(100dvh - var(--portfolio-nav-height, 32px));
    z-index: var(--z-sidebar);
    border-right: none;
    transform: translateX(-100%);
    transition: transform var(--motion-panel-leave);
  }

  .sidebar-open {
    transform: translateX(0);
    transition: transform var(--motion-panel-enter);
    box-shadow: var(--shadow-lg);
  }

  .sidebar-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .sidebar-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--color-text-muted);
    flex-shrink: 0;
    cursor: pointer;
    transition: background var(--motion-interactive), color var(--motion-interactive);
  }

  .sidebar-close:hover {
    background: var(--color-surface-2);
    color: var(--color-text);
  }
}

/* ── Header ───────────────────────────────────────────────── */

.sidebar-header {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  border-bottom: 1px solid var(--color-border-subtle);
}

.brand {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
}

.brand-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: var(--radius-lg);
  color: var(--color-bg);
  background: linear-gradient(145deg, var(--color-accent), color-mix(in oklch, var(--color-accent) 50%, var(--color-bg)));
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 30%),
    0 0 14px color-mix(in oklch, var(--color-accent) 30%, transparent);
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.brand-name {
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--color-text);
  line-height: 1.2;
}

.brand-sub {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-text-muted);
  line-height: 1.2;
}

.cmd-hint {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 32px;
  padding: 0 var(--space-2) 0 var(--space-3);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  background: var(--color-bg);
  color: var(--color-text-muted);
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  cursor: pointer;
  width: 100%;
  transition: background var(--motion-interactive), color var(--motion-interactive), border-color var(--motion-interactive);
}

.cmd-hint:hover {
  background: var(--color-surface-2);
  border-color: var(--color-border);
  color: var(--color-text);
}

.cmd-hint:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 1px;
}

.cmd-hint span {
  flex: 1;
  text-align: left;
}

.cmd-hint kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 4px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  line-height: 1.4;
}

/* ── Nav ──────────────────────────────────────────────────── */

.sidebar-nav {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  height: 32px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-lg);
  text-decoration: none;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text-muted);
  transition: background var(--motion-interactive), color var(--motion-interactive);
}

.nav-item:hover {
  background: var(--color-surface-2);
  color: var(--color-text);
}

.nav-label { flex: 1; }

.nav-count {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  line-height: 1.5;
}

.nav-item.router-link-exact-active {
  background: var(--color-active-bg);
  color: var(--color-active-text);
}

/* Accent marker on the active route */
.nav-item.router-link-exact-active::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--space-3));
  top: 8px;
  bottom: 8px;
  width: 2px;
  border-radius: 0 2px 2px 0;
  background: var(--color-accent);
}

.nav-item.router-link-exact-active svg { color: var(--color-accent); }

.nav-item.router-link-exact-active .nav-count {
  background: var(--color-surface);
  color: var(--color-text);
}

.nav-item:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}

/* ── Spacer ───────────────────────────────────────────────── */

.sidebar-spacer {
  flex: 1;
}

/* ── Footer ───────────────────────────────────────────────── */

.sidebar-footer {
  padding: var(--space-3);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  border-top: 1px solid var(--color-border-subtle);
}
</style>
