import {Batch} from './Desktop.tsx'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  CarFront,
  MessageCircle,
  Search,
  Plus,
  UsersRound,
  ArrowRight,
  Pencil,
  Trash2,
  Award,
  Pin,
  History,
  UserRoundPlus,
  Eye,
  ThumbsUp,
  Heart,
  Flame,
} from './BrandIcons.tsx'
import { useApp } from './context.ts'
import { demoId } from '../shared/model.ts'
import { Actions, Field, read } from './EntryForm.tsx'
import { Chat, Identity, type Person } from './Chat.tsx'
import { legal } from './Preferences.tsx'
import { quota } from './Tier.tsx'
import { useSignal } from './signals.ts'
import { resizePhoto } from './photo.ts'
import { Avatar, Verified, CreatorBadges, CreatorLinkSettings } from './Driver.tsx'
import { mediaRoot } from './runtime.ts'
type Custom = { background?:string|null; theme?: string; status?: string; subtitle?: string; cover?: string | null }
type Profile = Person & { bio: string; cars: { name: string; past: boolean }[]; customization?: Custom; followers?:number; following?:number; isFollowing?:boolean; publishedCount?:number; yearMember?:boolean }
type Reaction = 'like' | 'heart' | 'fire'
type Reactions = Record<Reaction, number> & { mine?: Reaction; views?: number }
type Post = Person & {
  id: number
  display_no?: number
  title: string
  problem: string
  solution: string
  state: string
  reason: string | null
  comments: number
  kind?: 'repair' | 'post' | 'news'
  photos?: string[]
  reactions?: Reactions
  created_at: string
  updated_at?:string|null
  pinned_at?:string|null
}
type Feed = { mine: string | null; profile: Profile | null; posts: Post[]; pinned?: Post[] }
type Revision = {id:number;changed_at:string;title:string;problem:string;solution:string}
type Comment = Person & {
  id: number
  content: string
  created_at: string
  slug: string
  removable: boolean
}
async function call<T>(op: string, args: Record<string, unknown> = {}) {
  return (await import('./cloud.ts')).social<T>(op, args)
}
const postNumber=(post:Post)=>String(post.display_no??post.id).padStart(4,'0')
const stamp = (time: string) =>
  new Date(time).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })
function Thread({
  post,
  visit,
  setup,
}: {
  post: Post
  visit: (s: string) => void
  setup: () => boolean
}) {
  const { run, busy, toast } = useApp()
  const [items, set] = useState<Comment[]>()
  const [more, setMore] = useState(false)
  const [count, total] = useState(post.comments)
  async function load(before?: number) {
    const { comments } = await call<{ comments: Comment[] }>('comments', { id: post.id, before })
    setMore(comments.length === 50)
    set((old) => (before ? [...(old || []), ...comments] : comments))
  }
  useEffect(() => total(post.comments), [post.comments])
  useSignal('feed', () => {
    if (items) void load().catch(() => {})
  })
  return (
    <div className="thread">
      <button className="text-button" onClick={() => (items ? set(undefined) : run(() => load()))}>
        <MessageCircle size={16} />
        Комментарии · {count}
      </button>
      {items && (
        <>
          <form
            className="line-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (!setup()) return
              const el = e.currentTarget,
                text = read(new FormData(el), 'text')
              if (!text) return
              void run(async () => {
                await call('comment', { id: post.id, text })
                el.reset()
                total(count + 1)
                await load()
              })
            }}
          >
            <input
              aria-label="Комментарий"
              name="text"
              required
              maxLength={500}
              placeholder="Оставить комментарий"
            />
            <button className="btn secondary" disabled={busy} aria-label="Отправить комментарий">
              <ArrowRight size={17} />
            </button>
          </form>
          {items.map((c) => (
            <div key={c.id} className="reply">
              <button className="slug" onClick={() => visit(c.slug)}>
                <Identity person={c} compact />
              </button>{' '}
              <small>{stamp(c.created_at)}</small>
              {c.removable && (
                <button
                  aria-label="Удалить комментарий"
                  className="remove"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await call('removeComment', { id: c.id })
                      total(Math.max(0, count - 1))
                      await load()
                      toast('Комментарий удалён')
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              )}
              <p translate="no">{c.content}</p>
            </div>
          ))}
          {more && (
            <button className="text-button" onClick={() => run(() => load(items.at(-1)?.id))}>
              Ещё комментарии
            </button>
          )}
        </>
      )}
    </div>
  )
}
function Editor({ initial, done }: { initial?: Profile | null; done: (s: string) => void }) {
  const { garage, run, open, toast } = useApp()
  const [picture, share] = useState(!!initial?.avatar)
  const [cars, set] = useState(initial?.cars || [])
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget),
      slug = read(fd, 'slug').toLowerCase()
    void run(async () => {
      await call('save', {
        slug,
        nickname: read(fd, 'nickname'),
        bio: read(fd, 'bio'),
        cars,
        agree: 'yes',
      })
      if (garage.profile?.avatar || initial?.avatar)
        await call('picture', {
          photo: picture ? garage.profile?.avatar || initial?.avatar : null,
          share: 'yes',
        })
      done(slug)
      toast('Профиль водителя опубликован')
    })
  }
  return (
    <form className="stack community-form" onSubmit={submit}>
      <h3>{initial ? 'Редактировать профиль' : 'Профиль водителя'}</h3>
      <p className="hint">
        Эти данные увидят участники сообщества. В личном гараже останутся пробег, история, фотографии и
        номера. Не указывайте их в описании.
      </p>
      <Field title="Уникальный ID">
        <input
          name="slug"
          required
          minLength={3}
          maxLength={24}
          pattern="[a-zA-Z0-9_]{3,24}"
          autoCapitalize="none"
          placeholder="Например, motorist_77"
          defaultValue={initial?.slug}
        />
        <small>Латинские буквы, цифры и _. Регистр не учитывается. ID можно менять только один раз в год.</small>
      </Field>
      <Field title="Имя или псевдоним">
        <input
          name="nickname"
          required
          maxLength={42}
          defaultValue={initial?.nickname || garage.profile?.name}
        />
      </Field>
      <Field title="О себе">
        <textarea name="bio" maxLength={300} defaultValue={initial?.bio} />
      </Field>
      <h3>Мои автомобили</h3>
      {cars.map((c, i) => (
        <div className="fleet-line" key={i}>
          <input
            required
            aria-label="Марка, модель и год"
            maxLength={72}
            placeholder="Audi A4 · 2012"
            value={c.name}
            onChange={(e) => set(cars.map((v, j) => (i === j ? { ...v, name: e.target.value } : v)))}
          />
          <select
            aria-label="Период владения"
            value={c.past ? 'past' : 'now'}
            onChange={(e) =>
              set(cars.map((v, j) => (i === j ? { ...v, past: e.target.value === 'past' } : v)))
            }
          >
            <option value="now">Сейчас</option>
            <option value="past">Раньше</option>
          </select>
          <button
            type="button"
            aria-label="Убрать автомобиль"
            onClick={() => set(cars.filter((_, j) => i !== j))}
          >
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      {cars.length < 30 && (
        <>
          <button
            className="text-button"
            type="button"
            onClick={() => set([...cars, { name: '', past: true }])}
          >
            <Plus size={16} />
            Добавить вручную
          </button>
          {garage.cars
            .filter((c) => c.id !== demoId)
            .map((c) => (
              <button
                type="button"
                className="text-button"
                key={c.id}
                onClick={() =>
                  set([
                    ...cars,
                    { name: [c.name, c.year].filter(Boolean).join(' · ').slice(0, 72), past: false },
                  ])
                }
              >
                <CarFront size={17} />
                Добавить {c.name}
              </button>
            ))}
        </>
      )}
      {(garage.profile?.avatar || initial?.avatar) && (
        <label className="share-check">
          <input type="checkbox" checked={picture} onChange={(e) => share(e.target.checked)} />
          Показывать фото всем участникам
        </label>
      )}
      <label className="share-check">
        <input type="checkbox" required />
        <span>
          Разрешаю публиковать выбранные данные по{' '}
          <a href={legal('sharing')} target="_blank" rel="noreferrer">
            условиям сообщества
          </a>
        </span>
      </label>
      <Actions label="Опубликовать профиль" />
      {initial && (
        <button
          className="text-button red"
          type="button"
          onClick={() =>
            open({
              type: 'confirm',
              title: 'Удалить публичный профиль?',
              description: 'Все ваши посты и комментарии будут удалены. Личный гараж сохранится.',
              action: () =>
                run(async () => {
                  await call('hide')
                  location.assign(location.pathname + '#community')
                  location.reload()
                  toast('Публичный профиль удалён')
                }),
            })
          }
        >
          Удалить публичный профиль
        </button>
      )}
    </form>
  )
}

const reactionOptions = [{key:'like',Icon:ThumbsUp,name:'Нравится'},{key:'heart',Icon:Heart,name:'Сердце'},{key:'fire',Icon:Flame,name:'Огонь'}] as const
function PostCard({ post, mine, visit, setup, reload }: { post: Post; mine?: string | null; visit: (slug: string) => void; setup: () => boolean; reload: () => void }) {
  const { user, run, busy, toast } = useApp()
  const [reactions, setReactions] = useState<Reactions | undefined>(post.reactions)
  const [views, setViews] = useState<number | undefined>(post.reactions?.views)
  const viewAnchor = useRef<HTMLElement>(null)
  const [confirm, setConfirm] = useState(false)
  const [editing,setEditing]=useState(false)
  const [history,setHistory]=useState<Revision[]|null>(null)
  const repair=!post.kind||post.kind==='repair'
  const canEdit=!!user && (post.slug===mine || (post.kind==='news'&&!!user.owner))
  useEffect(() => setReactions(post.reactions), [post.reactions])
  useEffect(() => {
    const n = post.reactions?.views
    if (typeof n === 'number') setViews(v => Math.max(v ?? 0, n))
  }, [post.reactions?.views])
  useEffect(() => {
    const anchor = viewAnchor.current
    if (!user || post.state !== 'approved' || !anchor) return
    let live = true, visible = false, counted = false, pending = false, attempts = 0
    let timer: number | undefined
    const stop = () => { if (timer !== undefined) window.clearTimeout(timer); timer = undefined }
    const schedule = (delay = 800) => {
      stop()
      if (!live || !visible || document.hidden || counted || pending || attempts >= 3) return
      timer = window.setTimeout(async () => {
        timer = undefined
        if (!live || !visible || document.hidden || counted || pending) return
        const rect = anchor.getBoundingClientRect()
        const pixels = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0))
        if (pixels < Math.min(120, rect.height / 2) || document.querySelector('dialog[open]')) { schedule(1200); return }
        pending = true
        attempts++
        try {
          const result = await (await import('./cloud.ts')).experience<{views:number}>('viewPost', {id: post.id})
          if (typeof result.views !== 'number') throw Error('view')
          counted = true
          if (live) setViews(v => Math.max(v ?? 0, result.views))
        } catch {
          // A transient network problem should not interrupt the feed.
        } finally {
          pending = false
          if (!counted) schedule(2500)
        }
      }, delay)
    }
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      schedule()
    }, {threshold: 0}) : null
    const fallback = () => {
      const r = anchor.getBoundingClientRect()
      const height = Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0))
      visible = height > 0 && r.height > 0
      if (!counted && timer === undefined) schedule()
      if (!visible) stop()
    }
    observer?.observe(anchor)
    if (!observer) {
      window.addEventListener('scroll', fallback, {passive:true})
      window.addEventListener('resize', fallback)
      fallback()
    }
    const resume = () => schedule()
    document.addEventListener('visibilitychange', resume)
    return () => {
      live = false
      stop()
      observer?.disconnect()
      window.removeEventListener('scroll', fallback)
      window.removeEventListener('resize', fallback)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [user?.id, post.id, post.state])
  return <article ref={viewAnchor} className={'story az-post'+(post.pinned_at?' az-pinned-post':'')}>
    <div className="az-post-head"><button className="slug" onClick={() => visit(post.slug)}><Identity person={post.kind==='news'?{...post,avatar:post.avatar||mediaRoot+'icon-192.png'}:post} /></button><small>№{postNumber(post)}<br />{stamp(post.created_at)}</small></div>
    {post.owner && <span className="az-official"><Verified size={18} kind={post.kind==='news'?'news':'account'}/> {post.kind==='news'?'Официальная новость AutoZar1x':'Официальная публикация'}</span>}
    {post.pinned_at&&<span className="az-pin-label"><Pin size={15}/> Закреплённая новость</span>}
    <h3 translate="no">{post.title}</h3>
    {post.updated_at&&<div className="az-edited"><small>Изменено {stamp(post.updated_at)}</small><button className="text-button" onClick={()=>{if(!setup())return;if(history!==null)setHistory(null);else void run(async()=>setHistory((await call<{items:Revision[]}>('postHistory',{id:post.id})).items))}}><History size={15}/> {history!==null?'Свернуть историю':'История изменений'}</button></div>}
    {history!==null&&<div className="az-revisions">{history.length?history.map(r=><details key={r.id}><summary>Предыдущая версия · {stamp(r.changed_at)}</summary><b>{r.title}</b><p>{r.problem}</p>{r.solution&&<p>{r.solution}</p>}</details>):<small>Нет доступных предыдущих версий.</small>}</div>}
    {editing&&<form className="stack az-edit-post" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void run(async()=>{await call(post.kind==='news'?'editNews':'editPost',{id:post.id,title:read(fd,'title'),text:read(fd,'text'),solution:read(fd,'solution')});setEditing(false);setHistory(null);toast(post.kind==='news'?'Новость обновлена':'Изменения отправлены на модерацию');reload()})}}><Field title="Заголовок"><input name="title" defaultValue={post.title} required minLength={3} maxLength={95}/></Field><Field title={repair?'Проблема':'Текст'}><textarea name="text" defaultValue={post.problem} rows={5} required minLength={repair?5:1} maxLength={repair?1300:2600}/></Field>{repair&&<Field title="Решение"><textarea name="solution" defaultValue={post.solution} rows={4} required minLength={5} maxLength={1300}/></Field>}{post.kind!=='news'&&<small>После изменения публикация снова пройдёт модерацию; лимит не списывается повторно.</small>}<div className="actions"><button className="btn primary" disabled={busy}>Сохранить</button><button type="button" className="btn secondary" onClick={()=>setEditing(false)}>Отмена</button></div></form>}
    {(!post.kind || post.kind === 'repair') && <b>Проблема</b>}
    <p className="az-post-text" translate="no">{post.problem}</p>
    {(!post.kind || post.kind === 'repair') && <><b>Решение</b><p className="az-post-text" translate="no">{post.solution}</p></>}
    {!!post.photos?.length && <div className="az-post-photos">{post.photos.map((src,i) => <img src={src} key={i} alt={'Фото ' + (i+1)} loading="lazy" />)}</div>}
    {post.state === 'approved' ? <>
      <div className="az-post-engagement"><div className="az-reactions">{reactionOptions.map(r => <button key={r.key} aria-label={r.name} aria-pressed={reactions?.mine===r.key} disabled={busy} onClick={() => {
        if (!setup()) return
        void run(async () => setReactions(await call<Reactions>('react',{id:post.id,reaction:r.key})))
      }}><r.Icon size={16}/> {reactions?.[r.key] || 0}</button>)}</div>
      <span className="az-post-views" title="Уникальные просмотры с момента запуска счётчика" aria-label={views === undefined ? 'Просмотры пока недоступны' : views + ' уникальных просмотров'}><Eye size={17} aria-hidden="true"/>{views === undefined ? '—' : views.toLocaleString('ru-RU')}</span></div>
      {user ? <Thread post={post} visit={visit} setup={setup} /> : <button className="text-button" onClick={setup}><MessageCircle size={16}/> Комментарии · {post.comments}</button>}
    </> : <strong className={post.reason?'red':'lime'}>{post.reason ? 'Отклонено · '+post.reason : 'На модерации'}</strong>}
    {canEdit&&<div className="az-post-tools"><button className="text-button" onClick={()=>setEditing(v=>!v)}><Pencil size={15}/> {editing?'Отменить правку':'Редактировать'}</button>{post.kind==='news'&&user?.owner&&<button className="text-button" disabled={busy} onClick={()=>void run(async()=>{await call('pinNews',{id:post.id,pinned:!post.pinned_at});toast(post.pinned_at?'Новость откреплена':'Новость закреплена');reload()})}><Pin size={15}/> {post.pinned_at?'Открепить':'Закрепить'}</button>}</div>}
    {canEdit && <div className="az-post-delete">
      {confirm ? <><small>Удалить публикацию №{postNumber(post)}? Использованный лимит не восстановится.</small><div className="actions"><button className="btn secondary" onClick={() => setConfirm(false)}>Отмена</button><button className="btn secondary az-danger" disabled={busy} onClick={() => run(async () => {await call(post.kind==='news'?'removeNews':'removePost',{id:post.id});setConfirm(false);toast('Публикация удалена. Лимит не восстанавливается.');reload()})}>Удалить</button></div></> : <button className="text-button az-danger" onClick={() => setConfirm(true)}><Trash2 size={15}/> Удалить публикацию</button>}
    </div>}
  </article>
}
function Composer({ news, done }: { news: boolean; done: (id: number) => void }) {
  const { run, busy, toast } = useApp()
  const [kind, setKind] = useState<'post'|'repair'>('post')
  const [photos, setPhotos] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  return <form className="stack community-form az-composer" onSubmit={e => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    void run(async () => {
      const result = await call<{id:number}>(news?'newsPost':'post',{kind, title:read(fd,'title'),text:read(fd,'text'),problem:read(fd,'problem'),solution:read(fd,'solution'),photos})
      toast(news?'Новость опубликована':'Пост отправлен на модерацию. Удаление не возвращает лимит.')
      done(result.id)
    })
  }}>
    <h3>{news?'Новая официальная новость':'Новая публикация'}</h3>
    {!news && <div className="auth-tabs"><button type="button" aria-pressed={kind==='post'} onClick={()=>setKind('post')}>Обычный пост</button><button type="button" aria-pressed={kind==='repair'} onClick={()=>setKind('repair')}>История ремонта</button></div>}
    <Field title="Заголовок"><input name="title" required minLength={3} maxLength={95} placeholder={news?'О чём новость?':'О чём хотите рассказать?'}/></Field>
    {news || kind==='post' ? <Field title="Текст"><textarea name="text" required maxLength={2600} rows={6} placeholder="Расскажите подробнее…"/></Field> : <><Field title="Проблема"><textarea name="problem" required minLength={5} maxLength={1300} rows={4}/></Field><Field title="Решение"><textarea name="solution" required minLength={5} maxLength={1300} rows={4}/></Field></>}
    {news && <div className="az-photo-picker stack">
      <div className="az-photo-heading"><strong>Фотографии</strong><span>{photos.length} / 3</span></div>
      <div className="az-photo-grid">{photos.map((src,i)=><div className="az-photo-preview" key={i}><img src={src} alt={'Фото '+(i+1)}/><button type="button" aria-label={'Удалить фото '+(i+1)} disabled={uploading} onClick={()=>setPhotos(old=>old.filter((_,j)=>i!==j))}><Trash2 size={16}/></button>{i===0&&<small>Первое фото</small>}</div>)}
      {photos.length<3&&<label className="az-photo-add"><input className="az-photo-input" type="file" aria-label="Добавить фотографии" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading||photos.length>=3} onChange={async e=>{
        const files=Array.from(e.target.files||[]).slice(0,3-photos.length)
        e.target.value=''
        if(!files.length)return
        setUploading(true)
        try {const resized=await Promise.all(files.map(f=>resizePhoto(f,'car')));setPhotos(old=>[...old,...resized].slice(0,3))}catch{toast('Не удалось обработать фото. Выберите JPEG, PNG или WebP до 15 МБ.')}finally{setUploading(false)}
      }}/><span className="az-photo-plus"><Plus size={25}/></span><strong>{uploading?'Обработка…':'Добавить фото'}</strong><small>Из галереи</small></label>}</div>
      <small>JPEG, PNG или WebP · до 15 МБ на фото</small>
    </div>}
    <p className="hint">{news?'Новость сразу появится у всех посетителей.':'Публикация появится в ленте после модерации. Даже при удалении использованный лимит не восстанавливается.'}</p>
    <button className="btn primary full" disabled={busy||uploading}>{news?'Опубликовать новость':'Отправить на модерацию'}</button>
  </form>
}
const themes: Record<string,string> = {default:'#333b43',lime:'#607b21',blue:'#28598e',violet:'#67459e',red:'#87313b',gold:'#98702a',ocean:'#176d77'}
function Customize({ profile, done }: { profile: Profile; done: () => void }) {
  const { user, run, busy, toast } = useApp()
  const [theme,setTheme]=useState(profile.customization?.theme||'default')
  const [cover,setCover]=useState<string|null>(profile.customization?.cover||null)
  const [background,setBackground]=useState<string|null>(profile.customization?.background||null)
  const [loading,setLoading]=useState(false)
  return <form className="stack community-form" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void run(async()=>{await (await import('./cloud.ts')).experience('profileBackground',{background});await call('customize',{theme,cover,status:read(fd,'status'),subtitle:user?.owner?read(fd,'subtitle'):''});toast('Оформление сохранено');done()})}}>
    <h3>Оформление профиля</h3><p className="hint">Измените обложку, цвет и статус. Предпросмотр обновляется сразу, а настройки будут видны в публичном профиле после сохранения.</p>
    <div className="az-cover az-cover-preview" style={{backgroundColor:themes[theme]||themes.default}}>{cover&&<img src={cover} alt="Обложка"/>}<span className="az-cover-preview-label"><Avatar name={profile.nickname} photo={profile.avatar}/><b className="az-name-label">{profile.nickname}{profile.owner&&<Verified size={14}/>}</b></span></div>
    <Field title="Цвет профиля"><div className="az-theme-palette">{Object.entries(themes).filter(([key])=>user?.owner||!['gold','ocean'].includes(key)).map(([key,color])=><button type="button" key={key} aria-label={key} aria-pressed={theme===key} style={{backgroundColor:color}} onClick={()=>setTheme(key)}/>)}</div></Field>
    <Field title="Статус"><input name="status" defaultValue={profile.customization?.status} maxLength={80} placeholder="Например, в дороге"/></Field>
    {user?.owner&&<Field title="Подпись создателя"><input name="subtitle" defaultValue={profile.customization?.subtitle} maxLength={100} placeholder="Создатель AutoZar1x"/></Field>}
    <Field title="Обложка"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setLoading(true);try{setCover(await resizePhoto(f,'car'))}catch{toast('Не удалось загрузить обложку')}finally{setLoading(false)}}}/></Field>
    {cover&&<button type="button" className="text-button" onClick={()=>setCover(null)}>Убрать обложку</button>}
    <Field title="Фон профиля · Pro"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setLoading(true);try{setBackground(await resizePhoto(file,'car'))}catch{toast('Не удалось загрузить фон')}finally{setLoading(false)}}}/></Field>{background&&<><div className="az-background-preview" style={{backgroundImage:'url('+background+')'}}/><button type="button" className="text-button" onClick={()=>setBackground(null)}>Удалить фон</button></>}
    <button className="btn primary full" disabled={busy||loading}>Сохранить оформление</button>
  </form>
}
function ProfileCard({profile,mine,write,edit,customize,message,reload,visit}: {profile:Profile;mine?:string|null;write:()=>void;edit:()=>void;customize:()=>void;message:()=>void;reload:()=>void;visit:(slug:string)=>void}) {
  const {user,plan,run,busy,toast}=useApp()
  const [list,setList]=useState<{kind:'followers'|'following';users:Person[];more:boolean}|null>(null)
  async function showList(kind:'followers'|'following',after?:string){const data=await call<{users:Person[]}>('followList',{slug:profile.slug,list:kind,after});setList(old=>({kind,users:after&&old?.kind===kind?[...old.users,...data.users.filter(x=>!old.users.some(y=>y.slug===x.slug))]:data.users,more:data.users.length===30}))}
  const achievements=[{label:'Первый пост',done:(profile.publishedCount||0)>=1},{label:'10 публикаций',done:(profile.publishedCount||0)>=10},{label:'50 публикаций',done:(profile.publishedCount||0)>=50},{label:'10 подписчиков',done:(profile.followers||0)>=10},{label:'Год в AutoZar1x',done:!!profile.yearMember}]
  const own=profile.slug===mine
  const custom=profile.customization||{}
  return <article className="driver-card az-profile">
    <div className="az-cover" style={{backgroundColor:themes[custom.theme||'default']||themes.default}}>{custom.cover&&<img src={custom.cover} alt="Обложка профиля"/>}</div>
    <div className={"az-profile-inner"+(custom.background?" az-profile-background":"")} style={custom.background?{backgroundImage:"linear-gradient(#101410bb,#101410ed),url("+custom.background+")"}:undefined}><div className="az-profile-avatar"><Avatar name={profile.nickname} photo={profile.avatar}/>{profile.owner&&!own&&<Verified size={20}/>}</div>
    <h2 translate="no"><span className="az-name-label">{profile.nickname}{profile.owner&&<Verified size={16}/>}</span></h2><small translate="no">@{profile.owner?'Zar1x':profile.slug}</small>
    {profile.owner&&<><small className="az-verified-sender"><Verified size={16}/> Официальный аккаунт AutoZar1x</small><CreatorBadges/></>}
    {custom.subtitle&&<b>{custom.subtitle}</b>}{custom.status&&<p className="az-status">{custom.status}</p>}{profile.bio&&<p translate="no">{profile.bio}</p>}
    <div className="az-profile-stats"><button onClick={()=>void run(async()=>{if(list?.kind==='followers')setList(null);else await showList('followers')})}><strong>{profile.followers||0}</strong><small>Подписчики</small></button><button onClick={()=>void run(async()=>{if(list?.kind==='following')setList(null);else await showList('following')})}><strong>{profile.following||0}</strong><small>Подписки</small></button><div className="az-stat-static"><strong>{profile.publishedCount||0}</strong><small>Публикации</small></div></div>
    {list&&<div className="az-follow-list"><div className="az-post-tools"><b>{list.kind==='followers'?'Подписчики':'Подписки'}</b><button className="text-button" onClick={()=>setList(null)}>Закрыть</button></div>{list.users.map(person=><button key={person.slug} className="tool-row" onClick={()=>visit(person.slug)}><Identity person={person}/><ArrowRight size={17}/></button>)}{list.users.length===0&&<small>Пока никого нет.</small>}{list.more&&<button className="btn secondary" onClick={()=>void run(()=>showList(list.kind,list.users.at(-1)?.slug))}>Показать ещё</button>}</div>}
    {!own&&mine&&<button className={'btn full '+(profile.isFollowing?'secondary':'primary')} disabled={busy} onClick={()=>void run(async()=>{await call('follow',{slug:profile.slug,following:!profile.isFollowing});toast(profile.isFollowing?'Вы отписались':'Вы подписались');setList(null);reload()})}><UserRoundPlus size={17}/> {profile.isFollowing?'Отписаться':'Подписаться'}</button>}
    <div className="az-achievements"><h3><Award size={19}/> Достижения</h3><div>{achievements.map(a=><span key={a.label} className={a.done?'earned':''} title={a.done?'Получено':'Ещё не получено'}><Award size={15}/> {a.label}{a.done?' · получено':''}</span>)}</div></div>
    {own&&user?.owner&&<CreatorLinkSettings/>}{own?<div className="az-profile-actions"><button className="btn primary" onClick={write}><Plus size={16}/> Новый пост</button><button className="btn secondary" onClick={edit}><Pencil size={16}/> Профиль</button>{(plan==='Pro'||user?.owner)&&<button className="btn secondary" onClick={customize}>Оформление</button>}</div>:(!profile.owner&&<button className="btn primary full" onClick={message}><MessageCircle size={17}/> Написать сообщение</button>)}
    {profile.cars.length>0&&<div className="az-profile-cars"><h3>Автомобили</h3>{profile.cars.map((car,i)=><div className="owned" key={i}><CarFront size={17}/>{car.name}<small>{car.past?'Раньше':'Сейчас'}</small></div>)}</div>}</div>
  </article>
}
export function Community({feedOnly=false,newsOnly=false,channelOnly=false,startMode}:{feedOnly?:boolean;newsOnly?:boolean;channelOnly?:boolean;startMode?:'chat'|'profile'|'search'}={}) {
  const {user,open,run,toast,go}=useApp()
  const [mode,show]=useState<'feed'|'search'|'chat'|'profile'|'edit'|'post'|'custom'>(startMode|| (feedOnly||newsOnly?'feed':'search'))
  const [feed,setFeed]=useState<Feed>()
  const [loading,setLoading]=useState(false)
  const [target,setTarget]=useState<string>()
  const [chat,talk]=useState<Person>()
  const [people,setPeople]=useState<Person[]>()
  const [query,setQuery]=useState('')
  const [search,setSearch]=useState('')
  const [failure,setError]=useState('')
  const [more,setMore]=useState(false)
  const [followingOnly,setFollowingOnly]=useState(false)
  const seq=useRef(0)
  const loadedPages=useRef(1)
  const mine=feed?.mine
  const profile=feed?.profile?.slug===target?feed?.profile:null
  async function load(slug?:string,before?:number,term=search,quiet=false,only=followingOnly) {
    const n=++seq.current
    if(!quiet)setLoading(true)
    try {
      const get=async(cursor?:number):Promise<Feed>=>{if(newsOnly){const data=await (await import('./cloud.ts')).publicNews<{posts:Post[];pinned?:Post[]}>(cursor);return {mine:user?.owner?'zar1x':null,profile:null,...data}}return call<Feed>('feed',{slug,before:cursor,query:term.trim().replace(/^[@№]/,''),following:!slug&&only})}
      const next=await get(before)
      const size=newsOnly?5:10
      let lastSize=next.posts.length
      if(quiet&&!before){
        for(let page=1;page<loadedPages.current&&lastSize===size;page++){
          if(n!==seq.current)return
          const part=await get(next.posts.at(-1)?.id)
          lastSize=part.posts.length
          next.posts.push(...part.posts.filter(p=>!next.posts.some(o=>o.id===p.id)))
        }
      }
      if(n!==seq.current)return
      setError('')
      if(before)loadedPages.current++;else if(!quiet)loadedPages.current=1
      setMore(lastSize===size)
      setFeed(old=>before&&old?{...next,pinned:old.pinned,posts:[...old.posts,...next.posts.filter(p=>!old.posts.some(o=>o.id===p.id))]}:next)
    } catch(e){if(n===seq.current)setError(e instanceof Error?e.message:'Не удалось загрузить')} finally {if(n===seq.current)setLoading(false)}
  }
  useEffect(()=>{
    const slug=location.hash.match(/^#community\/([a-z0-9_]{3,24})$/i)?.[1]
    const peer=location.hash.match(/^#messages\/([a-z0-9_]{3,24})$/i)?.[1]
    if(newsOnly||user){
      if(peer&&startMode==='chat'){void call<{users:Person[]}>('search',{slug:peer}).then(r=>talk(r.users.find(p=>p.slug===peer))).catch(e=>setError(e.message))}
      if(slug&&!newsOnly){setTarget(slug);show('profile');void load(slug,undefined,'')}
      else if(startMode==='profile'&&!newsOnly){void call<{mine?:string}>('privacy').then(r=>{if(r.mine){setTarget(r.mine);show('profile');void load(r.mine,undefined,'')}else show('edit')}).catch(e=>setError(e.message))}
      else {void load(undefined,undefined,'');if(location.hash==='#community/!create')show('edit')}
    }
    return()=>{seq.current++}
  },[user?.id,newsOnly])
  useSignal('feed',()=>{if((newsOnly||user)&&(mode==='feed'||mode==='profile'))void load(target,undefined,search,true)})
  function setup(){
    if(!user){open({type:'auth'});return false}
    if(newsOnly||mine)return true
    if(loading){toast('Загружаем профиль, попробуйте ещё раз.');return false}
    show('edit');return false
  }
  function visit(slug:string){
    if(newsOnly){go('community');location.hash='#community/'+slug;return}
    setTarget(slug);setSearch('');setQuery('');show('profile');void load(slug,undefined,'');document.querySelector('.az-app-layout>main')?.scrollTo(0,0);window.scrollTo(0,0)
  }
  function own(){
    if(mine)visit(mine);else if(user){if(loading){toast('Загружаем профиль…');return}show('edit')}else open({type:'auth'})
  }
  function switchTo(next:'feed'|'search'|'chat'){
    seq.current++;show(next);setTarget(undefined);setError('');setQuery('');setSearch('');if(next==='chat')talk(undefined);if(next==='feed'||!mine)void load(undefined,undefined,'');document.querySelector('.az-app-layout>main')?.scrollTo(0,0);window.scrollTo(0,0)
  }
  function write(){
    if(!setup())return
    if(newsOnly){show('post');return}
    void run(async()=>{const q=await call<{count:number;tier:string}>('quota');if(q.count>=quota[q.tier as keyof typeof quota]){toast('Лимит публикаций исчерпан. Удаление постов не возвращает лимит.');return}show('post');document.querySelector('.az-app-layout>main')?.scrollTo(0,0);window.scrollTo(0,0)})
  }
  if(!user&&!newsOnly)return <div className="stack blank join-hub"><UsersRound size={32} className="lime"/><h3>Сообщество AutoZar1x</h3><p>Общайтесь с водителями, ищите публикации и делитесь опытом.</p><button className="btn primary" onClick={()=>open({type:'auth'})}>Войти</button><button className="btn secondary" onClick={()=>open({type:'auth',register:true})}>Создать аккаунт</button></div>
  return <div className={"community stack az-community"+(channelOnly?" az-channel-feed":"")+(['post','edit','custom'].includes(mode)?" az-fullscreen-editor":"")}>
    {!newsOnly&&mode==='profile'&&startMode!=='profile'&&<button className="text-button az-context-back" onClick={()=>switchTo(startMode==='search'||!feedOnly?'search':'feed')}>← {startMode==='search'||!feedOnly?'К поиску по ID':'К публикациям'}</button>}
    {!newsOnly&&(mode==='edit'||mode==='custom')&&<button className="text-button" onClick={own}>← К профилю</button>}
    {failure&&<p role="alert">{failure} <button className="text-button" onClick={()=>load(target)}>Повторить</button></p>}
    {mode==='chat'?<Chat to={chat} choose={talk}/>:mode==='search'?<>
      <form className="line-form" onSubmit={e=>{e.preventDefault();void run(async()=>setPeople((await call<{users:Person[]}>('search',{slug:query.trim().replace(/^@/,'')})).users))}}><input aria-label="Поиск водителей" placeholder="Поиск водителей по ID" value={query} onChange={e=>setQuery(e.target.value)} required maxLength={25}/><button className="btn primary" aria-label="Найти"><Search size={18}/></button></form>
      <button className="tool-row az-creator az-search-result" onClick={()=>visit('zar1x')}><span><b>Открыть профиль создателя</b><small>AutoZar1x</small></span><ArrowRight size={18}/></button>
      {people?.map(p=><button key={p.slug} className="tool-row az-search-result" onClick={()=>visit(p.slug)}><Identity person={p}/><ArrowRight size={17}/></button>)}{people?.length===0&&<p>Ничего не найдено.</p>}
    </>:mode==='edit'?<Editor initial={profile?.slug===mine?profile:null} done={visit}/>:mode==='custom'&&profile?<Customize profile={profile} done={()=>visit(profile.slug)}/>:mode==='post'?<>
      <button className="text-button" onClick={()=>newsOnly||feedOnly?switchTo('feed'):own()}>← Назад</button><Composer news={newsOnly} done={()=>newsOnly||feedOnly?switchTo('feed'):own()}/>
    </>:<>
      {mode==='profile'&&profile&&<ProfileCard key={profile.slug} profile={profile} mine={mine} write={write} edit={()=>show('edit')} customize={()=>show('custom')} message={()=>{go('messages');location.hash='#messages/'+profile.slug}} reload={()=>void load(target,undefined,search,true)} visit={visit}/>}
      {mode==='feed'&&<><div className="az-feed-head"><div><h3>{channelOnly?'Новости и публикации':newsOnly?'От создателя':'Публикации водителей'}</h3><small>{channelOnly?'Последние новости проекта':newsOnly?'Обновления, объявления и жизнь проекта':'Все опубликованные записи, включая ваши. Старые материалы доступны ниже.'}</small></div>{(!newsOnly||user?.owner)&&<button className="btn primary" onClick={write}><Plus size={17}/>{newsOnly?'Новость':'Пост'}</button>}</div>
      {!newsOnly&&<label className="az-feed-filter"><input type="checkbox" checked={followingOnly} onChange={e=>{const v=e.target.checked;setFollowingOnly(v);void load(undefined,undefined,search,false,v)}}/> Только мои подписки</label>}
      {!newsOnly&&<form className="line-form" onSubmit={e=>{e.preventDefault();setSearch(query);void load(undefined,undefined,query)}}><input placeholder="Название, текст, автор или номер" aria-label="Поиск постов" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn secondary" aria-label="Найти пост"><Search size={18}/></button></form>}</>}
      {mode==='profile'&&<><h3>{target===mine?'Мои публикации':'Публикации водителя'}</h3><form className="line-form" onSubmit={e=>{e.preventDefault();setSearch(query);void load(target,undefined,query)}}><input placeholder="Поиск в публикациях профиля" aria-label="Поиск в публикациях профиля" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn secondary" aria-label="Найти пост"><Search size={18}/></button></form></>}
      <Batch size={1} group={[target,mode,search,followingOnly].join(':')}>
      {!loading&&(newsOnly||mode==='profile'&&!!profile)&&feed?.pinned?.map(p=><div key={'pin-'+p.id} className="az-pin-group"><div className="az-pinned-heading"><Pin size={18}/> Закреплено создателем</div><PostCard post={p} mine={mine} visit={visit} setup={setup} reload={()=>void load(target,undefined,search,true)}/></div>)}
      {!loading&&(!target||profile)&&feed?.posts.filter(p=>!feed.pinned?.some(x=>x.id===p.id)).map(p=><PostCard key={p.id} post={p} mine={mine} visit={visit} setup={setup} reload={()=>void load(target,undefined,search,true)}/>)}
      </Batch>
      {(loading||!feed)&&!failure&&<p role="status">Загружаем…</p>}
      {!loading&&feed&&!feed.posts.length&&!feed.pinned?.length&&<div className="blank"><MessageCircle/><h3>{search?'Ничего не найдено':newsOnly?'Новостей пока нет':'Публикаций пока нет'}</h3><p>{target===mine?'Создайте свой первый пост.':newsOnly?'Здесь будут официальные новости AutoZar1x.':'Новые публикации появятся здесь.'}</p></div>}
      {more&&!loading&&<button className="btn secondary" onClick={()=>load(target,feed?.posts.at(-1)?.id)}>Показать ещё</button>}
    </>}
  </div>
}
