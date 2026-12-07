export type Density = 'comfortable' | 'compact'
export type LiveIntervalMs = 1000 | 3000 | 5000
export type ChartStyle = 'immersive' | 'classic'

export interface Settings {
  density: Density
  reduceMotion: boolean
  liveIntervalMs: LiveIntervalMs
  chartStyle: ChartStyle
}

const DEFAULTS: Settings = {
  density: 'comfortable',
  reduceMotion: false,
  liveIntervalMs: 3000,
  chartStyle: 'classic',
}

/**
 * App settings, persisted in a cookie so the server renders the right
 * density/motion attributes (no flash on reload). Color mode is owned by
 * @nuxtjs/color-mode, not stored here.
 */
export function useSettings() {
  const cookie = useCookie<Partial<Settings>>('showcase-settings', {
    default: () => ({}),
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  const settings = useState<Settings>('settings', () => ({ ...DEFAULTS, ...cookie.value }))
  const isOpen = useState<boolean>('settings.isOpen', () => false)

  function update(patch: Partial<Settings>) {
    settings.value = { ...settings.value, ...patch }
    cookie.value = settings.value
  }

  function open() { isOpen.value = true }
  function close() { isOpen.value = false }
  function toggle() { isOpen.value = !isOpen.value }

  return { settings, update, isOpen, open, close, toggle }
}
