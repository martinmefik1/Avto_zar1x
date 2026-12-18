import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Megaphone } from './BrandIcons.tsx'
import { cloudUrl, publishableKey } from './runtime.ts'

type Notice = { message: string; expires_at: string | null }
const NoticeContext = createContext<Notice | null>(null)

export function BannerProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  useEffect(() => {
    let disposed = false
    let busy = false
    let controller: AbortController | null = null
    const refresh = async () => {
      if (disposed || busy) return
      busy = true
      controller = new AbortController()
      const timer = window.setTimeout(() => controller?.abort(), 8000)
      try {
        const res = await fetch(cloudUrl + '/rest/v1/rpc/autozar1x_banner_public', {
          method: 'POST',
          headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
          body: '{}',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!res.ok) return
        const rows: unknown = await res.json()
        if (disposed || !Array.isArray(rows)) return
        const item = rows[0]
        if (!item || typeof item.message !== 'string' || item.message.length > 500 || !item.message.trim()) {
          setNotice(null)
          return
        }
        if (item.expires_at !== null && (typeof item.expires_at !== 'string' || !Number.isFinite(Date.parse(item.expires_at)))) {
          setNotice(null)
          return
        }
        setNotice({ message: item.message, expires_at: item.expires_at })
      } catch {
        // Keep the last known notice during brief network failures; its expiry is still enforced.
      } finally {
        clearTimeout(timer)
        busy = false
      }
    }
    const resume = () => { if (!document.hidden) void refresh() }
    void refresh()
    const poll = window.setInterval(resume, 15000)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    window.addEventListener('online', resume)
    return () => {
      disposed = true
      controller?.abort()
      clearInterval(poll)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('online', resume)
    }
  }, [])
  useEffect(() => {
    if (!notice?.expires_at) return
    const delay = Date.parse(notice.expires_at) - Date.now()
    const timer = window.setTimeout(() => setNotice(prev => prev === notice ? null : prev), Math.max(0, Math.min(delay, 2147483647)))
    // For notices longer than the browser timeout limit, regular polling refreshes the timer.
    if (delay > 2147483647) clearTimeout(timer)
    return () => clearTimeout(timer)
  }, [notice])
  return <NoticeContext.Provider value={notice}>{children}</NoticeContext.Provider>
}

export function GlobalBanner({ inline = false }: { inline?: boolean }) {
  const notice = useContext(NoticeContext)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (inline) return
    const el = ref.current
    const root = document.documentElement
    const measure = () => root.style.setProperty('--az-banner-height', (el?.getBoundingClientRect().height || 0) + 'px')
    measure()
    const observer = el && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (el) observer?.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
      root.style.removeProperty('--az-banner-height')
    }
  }, [notice, inline])
  if (!notice) return null
  return (
    <div ref={ref} className={'az-global-banner' + (inline ? ' az-global-banner-inline' : ' az-global-banner-fixed')} role="status" aria-live="polite">
      <div className="az-global-banner-content">
        <Megaphone size={19} aria-hidden="true" />
        <div><strong>Важное уведомление</strong><span>{notice.message}</span></div>
      </div>
    </div>
  )
}
