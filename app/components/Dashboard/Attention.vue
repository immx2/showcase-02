<script setup lang="ts">
import { volumes } from '~/data/analytics'

const HOT_PCT = 90

const { instances } = useInstances()
const { openInstance, openVolume } = useAppDrawer()

const isOpen = ref(false)
const rootRef = ref<HTMLElement>()
onClickOutside(rootRef, () => { isOpen.value = false })
useEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape') isOpen.value = false
})

function select(issue: Issue) {
  isOpen.value = false
  issue.open()
}

interface Issue {
  id: string
  severity: 'critical' | 'warning'
  name: string
  detail: string
  open: () => void
}

const issues = computed<Issue[]>(() => {
  const critical: Issue[] = []
  const warning: Issue[] = []

  for (const i of instances.value) {
    const open = () => openInstance(i)
    if (i.state === 'faulted') {
      critical.push({ id: i.id, severity: 'critical', name: i.name, detail: 'Instance faulted', open })
    }
    else if (i.memPct >= HOT_PCT) {
      warning.push({ id: i.id, severity: 'warning', name: i.name, detail: `Memory ${i.memPct}%`, open })
    }
    else if (i.cpuPct >= HOT_PCT) {
      warning.push({ id: i.id, severity: 'warning', name: i.name, detail: `CPU ${i.cpuPct}%`, open })
    }
  }
  for (const v of volumes) {
    if (v.state === 'faulted') {
      critical.push({ id: v.id, severity: 'critical', name: v.name, detail: 'Volume faulted', open: () => openVolume(v) })
    }
  }

  return [...critical, ...warning]
})
</script>

<template>
  <div v-if="issues.length" ref="rootRef" class="attention">
    <button
      class="attention-btn ui-surface"
      :aria-expanded="isOpen"
      aria-haspopup="true"
      @click="isOpen = !isOpen"
    >
      <span class="issue-dot" :class="issues[0]!.severity" aria-hidden="true" />
      {{ issues.length }} {{ issues.length === 1 ? 'alert' : 'alerts' }}
    </button>

    <Transition name="dropdown">
      <ul v-if="isOpen" class="issue-list ui-surface" aria-label="Alerts">
        <li v-for="issue in issues" :key="issue.id">
          <button class="issue" @click="select(issue)">
            <span class="issue-dot" :class="issue.severity" aria-hidden="true" />
            <span class="issue-name">{{ issue.name }}</span>
            <span class="issue-detail">{{ issue.detail }}</span>
          </button>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.attention {
  position: relative;
  z-index: var(--z-chrome);
}

.attention-btn {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  height: 30px;
  padding: 0 var(--space-3);
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--motion-interactive), color var(--motion-interactive);
}

.attention-btn:hover,
.attention-btn[aria-expanded="true"] {
  background: var(--color-table-row);
  color: var(--color-text);
}

.issue-list {
  position: absolute;
  top: calc(100% + var(--space-2));
  right: 0;
  transform-origin: top right;
  width: max-content;
  min-width: 300px;
  padding: var(--space-1);
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
  list-style: none;
}

.issue {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-2) var(--space-3);
  border: none;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  text-align: left;
  cursor: pointer;
  transition: background var(--motion-interactive);
}

.issue:hover { background: var(--color-surface-2); }

.issue-dot {
  width: 6px;
  height: 6px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--color-status-starting);
}

.issue-dot.critical { background: var(--color-status-faulted); }

.issue-name { flex: 1; }

.issue-detail { color: var(--color-text-muted); }
</style>
