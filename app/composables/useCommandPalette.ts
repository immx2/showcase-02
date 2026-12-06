export function useCommandPalette() {
  const isOpen = useState<boolean>('command-palette.isOpen', () => false)
  /** Query the palette starts with on open (e.g. '?' for the shortcuts view). */
  const initialQuery = useState<string>('command-palette.initialQuery', () => '')

  function open() { openWith('') }
  function openWith(query: string) {
    initialQuery.value = query
    isOpen.value = true
  }
  function close() { isOpen.value = false }
  function toggle() {
    if (isOpen.value) close()
    else open()
  }

  return { isOpen, initialQuery, open, openWith, close, toggle }
}
