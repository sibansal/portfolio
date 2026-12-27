import { useCallback, useEffect, useState } from 'react'

const HASH = '#world'

// World view lives in the URL, so it can be shared and the Back button leaves it.
export default function useWorldToggle() {
  const [isWorld, setIsWorld] = useState(() => window.location.hash === HASH)

  useEffect(() => {
    const sync = () => setIsWorld(window.location.hash === HASH)
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  const enter = useCallback(() => {
    window.history.pushState({ world: true }, '', HASH)
    setIsWorld(true)
  }, [])

  const exit = useCallback(() => {
    if (window.history.state?.world) window.history.back()
    else window.history.replaceState(null, '', window.location.pathname + window.location.search)
    setIsWorld(false)
  }, [])

  return [isWorld, enter, exit]
}
