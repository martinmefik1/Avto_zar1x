import { useEffect, useState } from 'react'
import { BellRing, UsersRound } from 'lucide-react'
import { useApp } from './context.ts'
import { schedule, demoId } from '../shared/model.ts'
import { pagesBuild, mediaRoot } from './runtime.ts'
type Notice = { id: number; message: string; created_at: string; seen: boolean }
const list = async (before?: number) =>
  (await (await import('./cloud.ts')).social<{ items: Notice[] }>('inbox', { before })).items
function alertOnDevice(id: string, tag: string, body: string) {
  if (
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    localStorage.getItem('az-notify-' + id) !== 'on'
  )
    return
  try {
    const popup = new Notification('AutoZar1x', { body, tag, icon: mediaRoot + 'icon.svg' })
    popup.onclick = () => {
      window.focus()
      popup.close()
    }
  } catch {
    /* Mobile browsers can require an installed web app. The inbox always works. */
  }
}
export function useUnread() {
  const { user, garage, day } = useApp()
  const id = pagesBuild ? user?.id : null
  const [unread, set] = useState(false)
  useEffect(() => {
    if (!id) {
      set(false)
      return
    }
    let quit = false,
      seq = 0
    async function poll() {
      if (quit || !id || document.hidden) return
      const n = ++seq
      try {
        const latest = await list()
        if (quit || n !== seq) return
        set(latest.some((i) => !i.seen))
        const marker = 'az-seq-' + id
        const max = Number(localStorage.getItem(marker) || 0)
        if (latest.length && latest[0].id > max) {
          if (!latest[0].seen) alertOnDevice(id, 'az-inbox', 'У вас новое уведомление в AutoZar1x.')
          localStorage.setItem(marker, String(latest[0].id))
        }
      } catch {
        /* retry on next refresh */
      }
    }
    void poll()
    const t = setInterval(poll, 30000)
    window.addEventListener('az-inbox', poll)
    document.addEventListener('visibilitychange', poll)
    return () => {
      quit = true
      clearInterval(t)
      window.removeEventListener('az-inbox', poll)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [id])
  useEffect(() => {
    if (!id || localStorage.getItem('az-notify-' + id) !== 'on') return
    const needs = garage.cars
      .filter((c) => c.id !== demoId)
      .flatMap((c) => schedule(c, day).filter((s) => s.soon))
    const marker = 'az-to-' + id
    if (needs.length && localStorage.getItem(marker) !== day) {
      alertOnDevice(id, 'az-to', 'Проверьте план обслуживания. Ближайших работ — ' + needs.length)
      localStorage.setItem(marker, day)
    }
  }, [id, day, garage])
  return unread
}
export function Inbox() {
  const { user, toast, open } = useApp()
  const id = pagesBuild ? user?.id : null
  const [items, set] = useState<Notice[]>([])
  const [more, setMore] = useState(false)
  const [enabled, toggle] = useState(() => !!id && localStorage.getItem('az-notify-' + id) === 'on')
  async function load(before?: number) {
    if (!id) return
    try {
      const rows = await list(before)
      setMore(rows.length === 50)
      set((old) => (before ? [...old, ...rows] : rows))
      if (rows.some((r) => !r.seen))
        await (await import('./cloud.ts')).social('seen', { id: rows[0].id })
    } catch {
      toast('Не удалось загрузить уведомления.')
    }
  }
  useEffect(() => {
    void load()
  }, [id])
  if (!id) return null
  async function request() {
    if (!enabled) {
      try {
        if ((await Notification.requestPermission()) !== 'granted')
          return toast('Разрешите уведомления в настройках браузера.')
      } catch {
        return toast('Уведомления доступны в колокольчике.')
      }
    }
    localStorage.setItem('az-notify-' + id, enabled ? 'off' : 'on')
    toggle(!enabled)
  }
  return (
    <div className="inbox">
      {'Notification' in window && (
        <button className="btn secondary full" onClick={request}>
          <BellRing size={17} />
          {enabled ? 'Отключить уведомления браузера' : 'Уведомлять, пока сайт открыт'}
        </button>
      )}
      {items.length > 0 && <h3>События аккаунта</h3>}
      {items.map((i) => (
        <article key={i.id} className={i.seen ? '' : 'fresh'}>
          {i.message}
          <small>{new Date(i.created_at).toLocaleString('ru-RU')}</small>
        </article>
      ))}
      {more && (
        <button className="text-button" onClick={() => load(items.at(-1)?.id)}>
          Показать ещё
        </button>
      )}
      <button className="text-button" onClick={() => open({ type: 'community' })}>
        <UsersRound size={17} />
        Открыть сообщество
      </button>
    </div>
  )
}
