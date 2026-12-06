<script setup lang="ts">
import type { Kpi } from '~/composables/useDashboard'
import { useAnimatedCounter } from '~/composables/useAnimatedCounter'

const props = withDefaults(defineProps<{
  kpi?: Kpi
  /** When true (live mode), numeric display snaps without RAF animation. */
  live?: boolean
}>(), {
  kpi: undefined,
  live: false,
})

const target = computed(() => props.kpi?.value ?? 0)
const snap = toRef(props, 'live')
const animated = useAnimatedCounter(target, 600, snap)

const formattedValue = computed(() => {
  const v = animated.value
  switch (props.kpi!.format) {
    case 'percent':     return formatPercent(v)
    case 'throughput':  return formatThroughput(v, props.kpi!.unit ?? '')
    case 'bytes':       return formatGib(v)
    case 'number':
    default:            return formatNumber(v)
  }
})

const trendTarget = computed(() => Math.abs(props.kpi?.trend ?? 0))
const animatedTrend = useAnimatedCounter(trendTarget, 600, snap)
const trendFormatted = computed(() => `${animatedTrend.value.toFixed(1)}%`)

const isPositive = computed(() =>
  props.kpi!.trendPositiveWhenDown ? props.kpi!.trend <= 0 : props.kpi!.trend >= 0,
)
</script>

<template>
  <BaseCard class="kpi-card" :class="isPositive ? 'tint-positive' : 'tint-negative'">
    <MountSwap>
      <template #skeleton>
        <div class="kpi-skeleton">
          <div class="skel-line skel-label" />
          <div class="skel-line skel-value" />
          <div class="skel-line skel-spark" />
        </div>
      </template>

      <div class="kpi-content">
        <div class="kpi-top">
          <span class="kpi-label text-mono-label">{{ kpi!.label }}</span>
          <span class="kpi-trend" :class="isPositive ? 'positive' : 'negative'">
            <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
              <path v-if="kpi!.trend >= 0" d="M4 1L7 6H1L4 1Z" fill="currentColor" />
              <path v-else                 d="M4 7L1 2H7L4 7Z" fill="currentColor" />
            </svg>
            {{ trendFormatted }}
          </span>
        </div>
        <div class="kpi-bottom">
          <div class="kpi-value">{{ formattedValue }}</div>
          <div class="kpi-spark">
            <ChartSparkline
              :data="kpi!.sparkline"
              :color="isPositive ? 'var(--color-positive)' : 'var(--color-negative)'"
              :height="36"
              :animate="true"
              :morph="!live"
            />
          </div>
        </div>
      </div>
    </MountSwap>
  </BaseCard>
</template>

<style scoped>
/* Card shell: soft tint from the top, sparkline bleeds to the bottom edge */
.kpi-card {
  position: relative;
  overflow: hidden;
  background-image: linear-gradient(
    to bottom,
    color-mix(in oklch, var(--kpi-tint) 7%, transparent),
    transparent 55%
  );
  transition: border-color var(--motion-interactive);
}

.kpi-card.tint-positive { --kpi-tint: var(--color-positive); }
.kpi-card.tint-negative { --kpi-tint: var(--color-negative); }

.kpi-card:hover {
  /* oklab, not oklch: oklch would interpolate hue through purple for red on a teal border */
  border-color: color-mix(in oklab, var(--kpi-tint) 60%, var(--color-border));
}

.kpi-content {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1;
}

.kpi-bottom {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  margin-top: auto;
}

/* Cancel the card padding so the chart runs edge to edge along the bottom */
.kpi-spark {
  margin: 0 calc(-1 * var(--space-5)) calc(-1 * var(--space-4));
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.kpi-label {
  color: var(--color-text-muted);
}

.kpi-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 99px;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
}

.kpi-trend.positive {
  color: var(--color-positive);
  background: color-mix(in oklch, var(--color-positive) 14%, transparent);
}

.kpi-trend.negative {
  color: var(--color-negative);
  background: color-mix(in oklch, var(--color-negative) 14%, transparent);
}

.kpi-value {
  font-family: var(--font-mono);
  font-size: calc(var(--text-xl) * 1.1);
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.1;
}

/* Skeleton */
.kpi-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.skel-line {
  border-radius: var(--radius-sm);
  background: var(--color-surface-2);
  animation: pulse var(--motion-pulse-ui);
}

.skel-label { width: 60%; height: var(--text-xs); }
.skel-value { width: 45%; height: 22px; }
.skel-spark { width: 100%; height: 36px; }

</style>
