import type { Router } from 'vue-router'

// Writes from the same tick are merged into one history entry (client-only)
let pending: Record<string, string | undefined> = {}
let scheduled = false

function queueQuery(router: Router, path: string, name: string, value: string | undefined) {
  pending[name] = value
  if (scheduled) return
  scheduled = true
  queueMicrotask(() => {
    const current = router.currentRoute.value
    const query = { ...current.query, ...pending }
    pending = {}
    scheduled = false
    if (current.path !== path) return
    router.replace({ path, query, state: { drawer: !!window.history.state?.drawer } })
  })
}

/**
 * Two-way binding between a ref and a query parameter. Call from a page (or a
 * component inside it). The parameter is omitted while the value is the fallback.
 */
export function useQuerySync<T extends string>(
  name: string,
  state: Ref<T>,
  values: readonly T[],
  fallback: T,
) {
  const route = useRoute()
  const router = useRouter()
  const path = route.path

  const parse = (raw: unknown) => values.includes(raw as T) ? raw as T : fallback
  const write = () => queueQuery(router, path, name, state.value === fallback ? undefined : state.value)

  if (route.query[name] !== undefined) state.value = parse(route.query[name])
  // State carried over from elsewhere (e.g. the command palette) is reflected in the URL
  else if (state.value !== fallback) onMounted(write)

  watch(state, write)
  watch(() => route.query[name], (raw) => {
    if (route.path === path) state.value = parse(raw)
  })
}
