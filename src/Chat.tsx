import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Send, ShieldOff, MessageCircle } from 'lucide-react'
import { useSignal } from './signals.ts'
import { Avatar, Verified } from './Driver.tsx'
import { useApp } from './context.ts'
import { ping } from './connection.ts'
export type Person = { nickname: string; slug: string; avatar?: string; owner?: boolean }
export function Identity({ person: p, compact = false }: { person: Person; compact?: boolean }) {
  return (
    <span className="identity">
      <span className="az-avatar-verified"><Avatar name={p.nickname} photo={p.avatar} />{p.owner&&<Verified size={16}/>}</span>
      <span>
        <b translate="no">
          {compact ? '@' + (p.owner ? 'Zar1x' : p.slug) : p.nickname}{' '}
          {p.owner && <Verified size={17}/>}
        </b>
        {!compact && <small translate="no">@{p.owner ? 'Zar1x' : p.slug}</small>}
      </span>
    </span>
  )
}
type DM = { id: number; content: string; created_at: string; outgoing: boolean }
type Data = { allowed: boolean; blocked: boolean; items: DM[] }
const api = async <T,>(op: string, args: Record<string, unknown> = {}) =>
  (await import('./cloud.ts')).social<T>(op, args)
export function Chat({ to, choose }: { to?: Person; choose: (p?: Person) => void }) {
  const [rows, set] = useState<(Person & DM)[]>([])
  const [query,setQuery]=useState('')
  const [people,setPeople]=useState<Person[]>([])
  const [dialog, update] = useState<Data>()
  const [error, warn] = useState('')
  const [more, setMore] = useState(false)
  const { busy, run } = useApp()
  const n = useRef(0),
    end = useRef<HTMLDivElement>(null)
  async function load(before?: number) {
    const seq = ++n.current
    try {
      if (to) {
        const data = await api<Data>('chat', { slug: to.slug, before })
        if (seq !== n.current) return
        update((old) => ({
          ...data,
          items: before ? [...data.items, ...(old?.items || [])] : data.items,
        }))
        setMore(data.items.length === 60)
        if (!before)
          requestAnimationFrame(() => {
            if (end.current) end.current.scrollTop = end.current.scrollHeight
          })
      } else {
        const list = await api<{ items: (Person & DM)[] }>('conversations')
        if (seq === n.current) set(list.items)
      }
      warn('')
    } catch (e) {
      if (n.current === seq) warn(e instanceof Error ? e.message : 'Сообщения недоступны')
    }
  }
  useEffect(() => {
    update(undefined)
    warn('')
    void load()
    return () => {
      n.current++
    }
  }, [to?.slug])
  useSignal('mail', () => {
    void load()
  })
  if (!to)
    return (
      <div className="stack threads">
        <form className="line-form" onSubmit={e=>{e.preventDefault();void run(async()=>{{const [result,self]=await Promise.all([api<{users:Person[]}>('search',{slug:query.trim().replace(/^@/,'')}),api<{mine?:string}>('privacy')]);setPeople(result.users.filter(p=>!p.owner&&p.slug!==self.mine))}})}}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Начать диалог по ID" required maxLength={25}/><button className="btn primary">Найти</button></form>
        {people.map(p=><button key={p.slug} className="thread-item" onClick={()=>choose(p)}><Identity person={p}/></button>)}
        {error && <button className="text-button" onClick={() => load()}>Повторить загрузку</button>}
        {error ||
          (!rows.length && (
            <div className="blank">
              <MessageCircle />
              <h3>Личные сообщения</h3>
              <p>Найдите водителя по ID и нажмите «Написать» в его профиле.</p>
            </div>
          ))}
        {rows.map((p) => (
          <button key={p.slug} className="thread-item" onClick={() => choose(p)}>
            <Identity person={p} />
            <small translate="no">
              {p.outgoing ? 'Вы · ' : ''}
              {p.content}
            </small>
          </button>
        ))}
      </div>
    )
  return (
    <div className="chat stack">
      <div className="chat-header">
        <button aria-label="Назад к диалогам" onClick={() => choose()}>
          <ArrowLeft />
        </button>
        <Identity person={to} />
        <button
          className="text-button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api('block', { slug: to.slug, blocked: !dialog?.blocked })
              await load()
            })
          }
        >
          <ShieldOff size={16} />
          {dialog?.blocked ? 'Разблокировать' : 'Заблокировать'}
        </button>
      </div>
      {error && <p role="alert">{error} <button className="text-button" onClick={()=>load()}>Повторить</button></p>}
      {!dialog && !error && <small>Загружаем переписку…</small>}
      <div className="chat-log" ref={end} aria-live="polite">
        {more && (
          <button className="text-button" onClick={() => load(dialog?.items[0]?.id)}>
            Показать ещё
          </button>
        )}
        {dialog?.items.map((m) => (
          <div key={m.id} className={m.outgoing ? 'outgoing' : ''}>
            <span translate="no">{m.content}</span>
            <small>
              {new Date(m.created_at).toLocaleString('ru-RU', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </small>
          </div>
        ))}
        {!dialog?.items.length && <p>Начните разговор</p>}
      </div>
      {dialog &&
        (dialog.allowed ? (
          <form
            className="line-form"
            onSubmit={(e) => {
              e.preventDefault()
              const el = e.currentTarget,
                text = String(new FormData(el).get('text')).trim()
              if (!text) return
              void run(async () => {
                await api('message', { slug: to.slug, text })
                el.reset()
                ping('mail')
                await load()
              })
            }}
          >
            <input
              aria-label="Сообщение"
              maxLength={1500}
              name="text"
              placeholder="Написать сообщение"
              required
              disabled={busy}
            />
            <button className="btn primary" aria-label="Отправить" disabled={busy}>
              <Send size={18} />
            </button>
          </form>
        ) : (
          <p>Отправка сообщений ограничена.</p>
        ))}
    </div>
  )
}
