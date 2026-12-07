import { volumes, type Instance, type Volume } from '~/data/analytics'

type DrawerState =
  | { type: 'instance'; item: Instance }
  | { type: 'volume';   item: Volume }
  | null

// Guards against a second history.back() before the first popstate lands (client-only)
let closing = false

/** The open drawer lives in the URL (`?instance=` / `?volume=`), so it is linkable and Back closes it. */
export function useAppDrawer() {
  const router = useRouter()
  const { instances } = useInstances()

  const state = computed<DrawerState>(() => {
    const { instance, volume } = router.currentRoute.value.query
    if (instance) {
      const item = instances.value.find(i => i.id === instance)
      return item ? { type: 'instance', item } : null
    }
    const item = volumes.find(v => v.id === volume)
    return item ? { type: 'volume', item } : null
  })

  function withoutDrawer() {
    const { instance, volume, ...query } = router.currentRoute.value.query
    return { query, wasOpen: !!(instance || volume) }
  }

  function open(key: 'instance' | 'volume', id: string) {
    const { query, wasOpen } = withoutDrawer()
    const location = {
      path: router.currentRoute.value.path,
      query: { ...query, [key]: id },
      // `drawer` marks an entry we pushed, so close() knows it can go back
      state: { drawer: wasOpen ? !!window.history.state?.drawer : true },
    }
    return wasOpen ? router.replace(location) : router.push(location)
  }

  const openInstance = (instance: Instance) => open('instance', instance.id)
  const openVolume = (volume: Volume) => open('volume', volume.id)

  function close() {
    if (closing) return
    if (window.history.state?.drawer) {
      closing = true
      window.addEventListener('popstate', () => { closing = false }, { once: true })
      router.back()
    }
    else {
      router.replace({ path: router.currentRoute.value.path, query: withoutDrawer().query })
    }
  }

  return { state, openInstance, openVolume, close }
}
