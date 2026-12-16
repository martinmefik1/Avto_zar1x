import { useEffect, useRef } from 'react'
export function useSignal(name: string, listen: () => void) {
  const current = useRef(listen)
  current.current = listen
  useEffect(() => {
    function update() {
      if (!document.hidden) current.current()
    }
    window.addEventListener('az-' + name, update)
    document.addEventListener('visibilitychange', update)
    const fallback = window.setInterval(update, 65000)
    return () => {
      clearInterval(fallback)
      window.removeEventListener('az-' + name, update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [name])
}
