import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, BellRing, Headphones, UsersRound, X } from 'lucide-react'
import { useApp } from './context.ts'
import { schedule, demoId, shift, type Garage } from '../shared/model.ts'
import { pagesBuild, mediaRoot } from './runtime.ts'
type Notice = { id: number; message: string; created_at: string; seen: boolean }
const supportPrefix = 'Поддержка AutoZar1x · '
const isSupport = (notice: Notice) => notice.message.startsWith(supportPrefix)
const supportText = (notice: Notice) => notice.message.slice(supportPrefix.length)
export function SupportAlert({ notice, close, view }: { notice: Notice; close: () => void; view: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])
  return <dialog ref={ref} className="support-alert" aria-labelledby="support-alert-title" onCancel={e => { e.preventDefault(); close() }}>
    <div className="support-alert-body">
      <div className="support-alert-head"><span className="support-symbol"><Headphones size={24} /></span><button className="close" onClick={close} aria-label="Закрыть"><X size={20} /></button></div>
      <h2 id="support-alert-title">Сообщение от поддержки</h2>
      <small className="az-verified-sender"><BadgeCheck size={18} className="az-verified" aria-hidden="true"/> Официальный аккаунт поддержки AutoZar1x</small>
      <p translate="no">{supportText(notice)}</p>
      <small>{new Date(notice.created_at).toLocaleString('ru-RU')}</small>
      <button className="btn full support-alert-action" onClick={view}>Открыть уведомления</button>
      <button className="text-button center" onClick={close}>Закрыть</button>
    </div>
  </dialog>
}
const list = async (before?: number) =>
  (await (await import('./cloud.ts')).social<{ items: Notice[] }>('inbox', { before })).items
async function pushDates(garage: Garage) {
  const dates = garage.cars
    .filter((c) => c.id !== demoId)
    .flatMap((c) =>
      c.tasks.flatMap((t) =>
        t.dueDate ? [shift(t.dueDate, -30), shift(t.dueDate, -1), t.dueDate] : [],
      ),
    )
  await (await import('./cloud.ts')).device('schedule', { dates: [...new Set(dates)].sort() })
}
function alertOnDevice(id: string, tag: string, body: string, title = 'AutoZar1x') {
  if (
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    localStorage.getItem('az-notify-' + id) !== 'on'
  )
    return
  try {
    const popup = new Notification(title, { body, tag, icon: mediaRoot + 'icon.svg' })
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
  const [supportUnread, setSupportUnread] = useState(false)
  const [queue, setQueue] = useState<Notice[]>([])
  useEffect(() => {
    setQueue([])
    setSupportUnread(false)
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
        setSupportUnread(latest.some(i => !i.seen && isSupport(i)))
        const marker = 'az-seq-' + id
        const max = Number(localStorage.getItem(marker) || 0)
        const supportMarker = 'az-support-seq-' + id
        const stored = localStorage.getItem(supportMarker)
        const last = Number(stored || 0)
        const freshSupport = latest.filter(i => isSupport(i) && i.id > last && (stored !== null || !i.seen)).reverse()
        if (freshSupport.length) {
          setQueue(old => [...old, ...freshSupport.filter(i => !old.some(o => o.id === i.id))])
        }
        if (latest.length && latest[0].id > last)
          localStorage.setItem(supportMarker, String(latest[0].id))
        if (latest.length && latest[0].id > max) {
          const support = freshSupport.at(-1)
          if (support) alertOnDevice(id, 'az-support-' + support.id, supportText(support), 'Сообщение от поддержки')
          else if (!latest[0].seen) alertOnDevice(id, 'az-event-' + latest[0].id, latest[0].message, 'AutoZar1x · Событие аккаунта')
          localStorage.setItem(marker, String(latest[0].id))
        }
      } catch {
        /* retry on next refresh */
      }
    }
    void poll()
    const t = setInterval(poll, 30000)
    const wake = (e: MessageEvent) => { if (e.data === 'az-push-inbox') void poll() }
    navigator.serviceWorker?.addEventListener('message', wake)
    window.addEventListener('az-inbox', poll)
    document.addEventListener('visibilitychange', poll)
    return () => {
      quit = true
      clearInterval(t)
      navigator.serviceWorker?.removeEventListener('message', wake)
      window.removeEventListener('az-inbox', poll)
      document.removeEventListener('visibilitychange', poll)
    }
  }, [id])
  useEffect(() => {
    if (!id) return
    if (localStorage.getItem('az-notify-' + id) === 'push') {
      void pushDates(garage).catch(() => {})
      return
    }
    if (localStorage.getItem('az-notify-' + id) !== 'on') return
    const needs = garage.cars
      .filter((c) => c.id !== demoId)
      .flatMap((c) => schedule(c, day).filter((s) => s.soon))
    const marker = 'az-to-' + id
    if (needs.length && localStorage.getItem(marker) !== day) {
      alertOnDevice(id, 'az-to', 'Проверьте план обслуживания. Ближайших работ — ' + needs.length)
      localStorage.setItem(marker, day)
    }
  }, [id, day, garage])
  useEffect(() => {
    if (id && localStorage.getItem('az-notify-' + id) === 'push')
      void import('./cloud.ts').then(c => c.pushSwitch(true)).catch(() => {})
  }, [id])
  return { unread, supportUnread, support: queue[0], dismissSupport: () => setQueue(old => old.slice(1)) }
}
export function Inbox() {
  const { user, toast, open, garage } = useApp()
  const id = pagesBuild ? user?.id : null
  const [items, set] = useState<Notice[]>([])
  const [more, setMore] = useState(false)
  const [mode, toggle] = useState(() => (id && localStorage.getItem('az-notify-' + id)) || 'off')
  const [working, wait] = useState(false)
  const enabled = mode === 'on' || mode === 'push'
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
    const refresh = () => void load()
    refresh()
    window.addEventListener('az-inbox', refresh)
    return () => window.removeEventListener('az-inbox', refresh)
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
    wait(true)
    let next = enabled ? 'off' : 'on'
    try {
      const cloud = await import('./cloud.ts')
      if (!enabled) {
        await cloud.pushSwitch(true)
        next = 'push'
        await pushDates(garage)
      } else if (mode === 'push') await cloud.pushSwitch(false)
    } catch {
      if (enabled) {
        toast('Отключить не удалось. Повторите позже.')
        return
      }
      toast(
        next === 'on'
          ? 'Фоновая доставка недоступна. Уведомления включены при открытом сайте.'
          : 'События аккаунта включены. Не удалось обновить даты ТО.',
      )
    } finally {
      wait(false)
    }
    localStorage.setItem('az-notify-' + id, next)
    toggle(next)
  }
  return (
    <div className="inbox">
      {'Notification' in window && (
        <button className="btn secondary full" disabled={working} onClick={request}>
          <BellRing size={17} />
          {enabled ? 'Отключить уведомления браузера' : 'Включить уведомления'}
        </button>
      )}
      <small>
        {!('Notification' in window)
          ? 'На iPhone добавьте сайт на экран «Домой» и откройте его оттуда для включения уведомлений.'
          : mode === 'push'
            ? 'Включены фоновые уведомления с содержанием событий аккаунта и напоминаниями о ТО. Текст может отображаться на экране блокировки в зависимости от настроек устройства.'
            : mode === 'on'
              ? 'Уведомляем, пока сайт открыт.'
              : 'При включении фоновых уведомлений сохраним адрес и ключи доставки, даты напоминаний и будем передавать содержание событий в зашифрованном виде. Текст может отображаться на экране блокировки.'}
      </small>
      {items.length > 0 && <h3>События аккаунта</h3>}
      {items.map((i) => (
        <article key={i.id} className={[!i.seen ? 'fresh' : '', isSupport(i) ? 'support-notice' : ''].join(' ')}>
          {isSupport(i) ? <><strong className="support-notice-label"><Headphones size={17} /> Сообщение от поддержки</strong><small className="az-verified-sender"><BadgeCheck size={16} className="az-verified"/> Официальный аккаунт поддержки AutoZar1x</small><div translate="no">{supportText(i)}</div></> : i.message}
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

export function NotificationPrompt() {
  const {user,garage,toast}=useApp()
  const id=pagesBuild?user?.id:null
  const [show,setShow]=useState(false)
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    if(!id||!('Notification' in window)||Notification.permission==='denied'||localStorage.getItem('az-notify-'+id)==='push'||localStorage.getItem('az-notify-prompt-'+id)) {setShow(false);return}
    setShow(true)
  },[id])
  if(!id||!show)return null
  const dismiss=()=>{localStorage.setItem('az-notify-prompt-'+id,'later');setShow(false)}
  return <aside className="az-notify-prompt" role="region" aria-label="Включить уведомления"><BellRing size={24}/><div><b>Не пропускайте важное</b><p>Сообщения, новости аккаунта и напоминания о ТО.</p></div><div className="actions"><button className="btn secondary" onClick={dismiss}>Позже</button><button className="btn primary" disabled={busy} onClick={async()=>{
    setBusy(true)
    try{
      if(await Notification.requestPermission()!=='granted'){dismiss();return}
      const cloud=await import('./cloud.ts')
      await cloud.pushSwitch(true)
      localStorage.setItem('az-notify-'+id,'push')
      await pushDates(garage).catch(()=>{})
      toast('Уведомления включены')
      dismiss()
    }catch{toast('Не удалось включить фоновые уведомления. Повторите в настройках.')}finally{setBusy(false)}
  }}>Разрешить</button></div></aside>
}
