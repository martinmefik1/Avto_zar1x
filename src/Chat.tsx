import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Send, ShieldOff, MessageCircle, Archive, ArchiveRestore, Trash2, Ellipsis } from 'lucide-react'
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
type Thread=Person & DM & {archived?:boolean}
type Data = { allowed: boolean; blocked: boolean; items: DM[] }
const api = async <T,>(op: string, args: Record<string, unknown> = {}) =>
  (await import('./cloud.ts')).social<T>(op, args)
export function Chat({ to, choose }: { to?: Person; choose: (p?: Person) => void }) {
  const [rows, set] = useState<Thread[]>([])
  const [archived,setArchived]=useState(false)
  const [menu,setMenu]=useState<string>()
  const [confirm,setConfirm]=useState<string>()
  const [threadMore,setThreadMore]=useState(false)
  const [query,setQuery]=useState('')
  const [people,setPeople]=useState<Person[]>([])
  const [dialog, update] = useState<Data>()
  const [error, warn] = useState('')
  const [more, setMore] = useState(false)
  const { busy, run, toast } = useApp()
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
        const list = await api<{items:Thread[]}>('conversations',{archived,before})
        if(seq===n.current){set(old=>before?[...old,...list.items.filter(x=>!old.some(y=>y.slug===x.slug))]:list.items);setThreadMore(list.items.length===60)}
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
  }, [to?.slug,archived])
  useSignal('mail', () => {
    void load()
  })
  async function manage(slug:string,action:'archive'|'restore'|'delete'){await api('chatManage',{slug,action});setMenu(undefined);setConfirm(undefined);toast(action==='archive'?'Чат перенесён в архив':action==='restore'?'Чат возвращён':'История удалена у вас');if(to)choose();else await load();ping('mail')}
  if (!to)
    return (
      <div className="stack threads">
        <button className="az-archive-link" onClick={()=>{setArchived(v=>!v);setMenu(undefined);setConfirm(undefined);set([])}}>{archived?<ArrowLeft size={20}/>:<Archive size={20}/>}<span>{archived?'Все диалоги':'Архив чатов'}</span><small>{archived?'Вернуться':'Открыть'}</small></button>
        <form className="line-form" onSubmit={e=>{e.preventDefault();void run(async()=>{{const [result,self]=await Promise.all([api<{users:Person[]}>('search',{slug:query.trim().replace(/^@/,'')}),api<{mine?:string}>('privacy')]);setPeople(result.users.filter(p=>!p.owner&&p.slug!==self.mine))}})}}><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Начать диалог по ID" required maxLength={25}/><button className="btn primary">Найти</button></form>
        {people.map(p=><button key={p.slug} className="thread-item" onClick={()=>choose(p)}><Identity person={p}/></button>)}
        {error && <button className="text-button" onClick={() => load()}>Повторить загрузку</button>}
        {error ||
          (!rows.length && (
            <div className="blank">
              <MessageCircle />
              <h3>{archived?'Архив пуст':'Личные сообщения'}</h3>
              <p>{archived?'Архивированные диалоги появятся здесь.':'Найдите водителя по ID и начните диалог.'}</p>
            </div>
          ))}
        {rows.map(p=><article key={p.slug} className="az-thread"><div className="az-thread-main"><button className="az-thread-open" onClick={()=>choose(p)}><Identity person={p}/><small translate="no">{p.outgoing?'Вы · ':''}{p.content}</small></button><div className="az-thread-side"><small>{new Date(p.created_at).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}</small><button aria-label={'Действия чата '+p.nickname} aria-expanded={menu===p.slug} onClick={()=>{setMenu(menu===p.slug?undefined:p.slug);setConfirm(undefined)}}><Ellipsis size={21}/></button></div></div>{menu===p.slug&&<div className="az-thread-actions"><button disabled={busy} onClick={()=>void run(()=>manage(p.slug,archived?'restore':'archive'))}>{archived?<ArchiveRestore size={17}/>:<Archive size={17}/>} {archived?'Вернуть из архива':'В архив'}</button><button className="az-danger-text" onClick={()=>setConfirm(p.slug)}><Trash2 size={17}/> Удалить</button></div>}{confirm===p.slug&&<div className="az-thread-confirm"><p>Удалить историю только у вас? У собеседника сообщения сохранятся.</p><div><button className="text-button" onClick={()=>setConfirm(undefined)}>Отмена</button><button className="az-danger-text" disabled={busy} onClick={()=>void run(()=>manage(p.slug,'delete'))}>Удалить</button></div></div>}</article>)}
        {threadMore&&<button className="btn secondary" onClick={()=>void load(rows.at(-1)?.id)}>Показать ещё</button>}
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
