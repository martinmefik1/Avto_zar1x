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
  BadgeCheck,
} from 'lucide-react'
import { useApp } from './context.ts'
import { demoId } from '../shared/model.ts'
import { Actions, Field, read } from './EntryForm.tsx'
import { Chat, Identity, type Person } from './Chat.tsx'
import { legal } from './Preferences.tsx'
import { quota } from './Tier.tsx'
import { useSignal } from './signals.ts'
import { resizePhoto } from './photo.ts'
import { Avatar, Verified, CreatorBadges } from './Driver.tsx'
import { mediaRoot } from './runtime.ts'
type Custom = { theme?: string; status?: string; subtitle?: string; cover?: string | null }
type Profile = Person & { bio: string; cars: { name: string; past: boolean }[]; customization?: Custom }
type Reaction = 'like' | 'heart' | 'fire'
type Reactions = Record<Reaction, number> & { mine?: Reaction }
type Post = Person & {
  id: number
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
}
type Feed = { mine: string | null; profile: Profile | null; posts: Post[] }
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

const reactionOptions = [{key:'like',label:'👍',name:'Нравится'},{key:'heart',label:'❤️',name:'Сердце'},{key:'fire',label:'🔥',name:'Огонь'}] as const
function PostCard({ post, mine, visit, setup, reload }: { post: Post; mine?: string | null; visit: (slug: string) => void; setup: () => boolean; reload: () => void }) {
  const { user, run, busy, toast } = useApp()
  const [reactions, setReactions] = useState<Reactions | undefined>(post.reactions)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => setReactions(post.reactions), [post.reactions])
  return <article className="story az-post">
    <div className="az-post-head"><button className="slug" onClick={() => visit(post.slug)}><Identity person={post.kind==='news'?{...post,avatar:post.avatar||mediaRoot+'icon-192.png'}:post} /></button><small>№{post.id}<br />{stamp(post.created_at)}</small></div>
    {post.owner && <span className="az-official"><BadgeCheck size={18} aria-hidden="true"/> {post.kind==='news'?'Официальная новость':'Официальная публикация'}</span>}
    <h3 translate="no">{post.title}</h3>
    {(!post.kind || post.kind === 'repair') && <b>Проблема</b>}
    <p className="az-post-text" translate="no">{post.problem}</p>
    {(!post.kind || post.kind === 'repair') && <><b>Решение</b><p className="az-post-text" translate="no">{post.solution}</p></>}
    {!!post.photos?.length && <div className="az-post-photos">{post.photos.map((src,i) => <img src={src} key={i} alt={'Фото ' + (i+1)} loading="lazy" />)}</div>}
    {post.state === 'approved' ? <>
      <div className="az-reactions">{reactionOptions.map(r => <button key={r.key} aria-label={r.name} aria-pressed={reactions?.mine===r.key} disabled={busy} onClick={() => {
        if (!setup()) return
        void run(async () => setReactions(await call<Reactions>('react',{id:post.id,reaction:r.key})))
      }}>{r.label} {reactions?.[r.key] || 0}</button>)}</div>
      {user ? <Thread post={post} visit={visit} setup={setup} /> : <button className="text-button" onClick={setup}><MessageCircle size={16}/> Комментарии · {post.comments}</button>}
    </> : <strong className={post.reason?'red':'lime'}>{post.reason ? 'Отклонено · '+post.reason : 'На модерации'}</strong>}
    {(post.slug===mine || (post.kind==='news' && user?.owner)) && <div className="az-post-delete">
      {confirm ? <><small>Удалить публикацию №{post.id}? Использованный лимит не восстановится.</small><div className="actions"><button className="btn secondary" onClick={() => setConfirm(false)}>Отмена</button><button className="btn secondary az-danger" disabled={busy} onClick={() => run(async () => {await call('removePost',{id:post.id});setConfirm(false);toast('Публикация удалена. Лимит не восстанавливается.');reload()})}>Удалить</button></div></> : <button className="text-button az-danger" onClick={() => setConfirm(true)}><Trash2 size={15}/> Удалить публикацию</button>}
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
    {news && <><Field title="Фотографии (до 3)"><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || photos.length>=3} onChange={async e=>{
      const files=Array.from(e.target.files||[]).slice(0,3-photos.length)
      e.target.value=''
      setUploading(true)
      try {const resized=await Promise.all(files.map(f=>resizePhoto(f,'car')));setPhotos(old=>[...old,...resized].slice(0,3))}catch{toast('Не удалось обработать фото. Выберите JPEG, PNG или WebP.')}finally{setUploading(false)}
    }}/></Field><div className="az-post-photos">{photos.map((src,i)=><button type="button" key={i} onClick={()=>setPhotos(old=>old.filter((_,j)=>i!==j))}><img src={src} alt="Убрать фотографию"/><small>Убрать</small></button>)}</div></>}
    <p className="hint">{news?'Новость сразу появится у всех посетителей.':'Публикация появится в ленте после модерации. Даже при удалении использованный лимит не восстанавливается.'}</p>
    <button className="btn primary full" disabled={busy||uploading}>{news?'Опубликовать новость':'Отправить на модерацию'}</button>
  </form>
}
const themes: Record<string,string> = {default:'#333b43',lime:'#607b21',blue:'#28598e',violet:'#67459e',red:'#87313b',gold:'#98702a',ocean:'#176d77'}
function Customize({ profile, done }: { profile: Profile; done: () => void }) {
  const { user, run, busy, toast } = useApp()
  const [theme,setTheme]=useState(profile.customization?.theme||'default')
  const [cover,setCover]=useState<string|null>(profile.customization?.cover||null)
  const [loading,setLoading]=useState(false)
  return <form className="stack community-form" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void run(async()=>{await call('customize',{theme,cover,status:read(fd,'status'),subtitle:user?.owner?read(fd,'subtitle'):''});toast('Оформление сохранено');done()})}}>
    <h3>Оформление профиля</h3>
    <div className="az-cover" style={{backgroundColor:themes[theme]||themes.default}}>{cover&&<img src={cover} alt="Обложка"/>}</div>
    <Field title="Цвет профиля"><div className="az-theme-palette">{Object.entries(themes).filter(([key])=>user?.owner||!['gold','ocean'].includes(key)).map(([key,color])=><button type="button" key={key} aria-label={key} aria-pressed={theme===key} style={{backgroundColor:color}} onClick={()=>setTheme(key)}/>)}</div></Field>
    <Field title="Статус"><input name="status" defaultValue={profile.customization?.status} maxLength={80} placeholder="Например, в дороге"/></Field>
    {user?.owner&&<Field title="Подпись создателя"><input name="subtitle" defaultValue={profile.customization?.subtitle} maxLength={100} placeholder="Создатель AutoZar1x"/></Field>}
    <Field title="Обложка"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setLoading(true);try{setCover(await resizePhoto(f,'car'))}catch{toast('Не удалось загрузить обложку')}finally{setLoading(false)}}}/></Field>
    {cover&&<button type="button" className="text-button" onClick={()=>setCover(null)}>Убрать обложку</button>}
    <button className="btn primary full" disabled={busy||loading}>Сохранить оформление</button>
  </form>
}
function ProfileCard({profile,mine,write,edit,customize,message}: {profile:Profile;mine?:string|null;write:()=>void;edit:()=>void;customize:()=>void;message:()=>void}) {
  const {user,plan}=useApp()
  const own=profile.slug===mine
  const custom=profile.customization||{}
  return <article className="driver-card az-profile">
    <div className="az-cover" style={{backgroundColor:themes[custom.theme||'default']||themes.default}}>{custom.cover&&<img src={custom.cover} alt="Обложка профиля"/>}</div>
    <div className="az-profile-inner"><div className="az-profile-avatar"><Avatar name={profile.nickname} photo={profile.avatar}/>{profile.owner&&<Verified size={26}/>}</div>
    <h2 translate="no">{profile.nickname} {profile.owner&&<Verified/>}</h2><small translate="no">@{profile.owner?'Zar1x':profile.slug}</small>
    {profile.owner&&<><small className="az-verified-sender"><Verified size={16}/> Официальный аккаунт AutoZar1x</small><CreatorBadges/></>}
    {custom.subtitle&&<b>{custom.subtitle}</b>}{custom.status&&<p className="az-status">{custom.status}</p>}{profile.bio&&<p translate="no">{profile.bio}</p>}
    {own?<div className="az-profile-actions"><button className="btn primary" onClick={write}><Plus size={16}/> Новый пост</button><button className="btn secondary" onClick={edit}><Pencil size={16}/> Профиль</button>{(plan==='Pro'||user?.owner)&&<button className="btn secondary" onClick={customize}>Оформление</button>}</div>:(!profile.owner&&<button className="btn primary full" onClick={message}><MessageCircle size={17}/> Написать сообщение</button>)}
    {profile.cars.length>0&&<div className="az-profile-cars"><h3>Автомобили</h3>{profile.cars.map((car,i)=><div className="owned" key={i}><CarFront size={17}/>{car.name}<small>{car.past?'Раньше':'Сейчас'}</small></div>)}</div>}</div>
  </article>
}
export function Community({feedOnly=false,newsOnly=false}:{feedOnly?:boolean;newsOnly?:boolean}={}) {
  const {user,open,run,toast,go}=useApp()
  const [mode,show]=useState<'feed'|'search'|'chat'|'profile'|'edit'|'post'|'custom'>(feedOnly||newsOnly?'feed':'search')
  const [feed,setFeed]=useState<Feed>()
  const [loading,setLoading]=useState(false)
  const [target,setTarget]=useState<string>()
  const [chat,talk]=useState<Person>()
  const [people,setPeople]=useState<Person[]>()
  const [query,setQuery]=useState('')
  const [search,setSearch]=useState('')
  const [failure,setError]=useState('')
  const [more,setMore]=useState(false)
  const seq=useRef(0)
  const loadedPages=useRef(1)
  const mine=feed?.mine
  const profile=feed?.profile?.slug===target?feed?.profile:null
  async function load(slug?:string,before?:number,term=search,quiet=false) {
    const n=++seq.current
    if(!quiet)setLoading(true)
    try {
      const get=async(cursor?:number):Promise<Feed>=>newsOnly ? {mine:user?.owner?'zar1x':null,profile:null,posts:(await (await import('./cloud.ts')).publicNews<{posts:Post[]}>(cursor)).posts} : await call<Feed>('feed',{slug,before:cursor,query:term})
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
      setFeed(old=>before&&old?{...next,posts:[...old.posts,...next.posts.filter(p=>!old.posts.some(o=>o.id===p.id))]}:next)
    } catch(e){if(n===seq.current)setError(e instanceof Error?e.message:'Не удалось загрузить')} finally {if(n===seq.current)setLoading(false)}
  }
  useEffect(()=>{
    const slug=location.hash.match(/^#community\/([a-z0-9_]{3,24})$/i)?.[1]
    if(newsOnly||user){
      if(slug&&!newsOnly){setTarget(slug);show('profile');void load(slug,undefined,'')}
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
    setTarget(slug);setSearch('');setQuery('');show('profile');void load(slug,undefined,'');window.scrollTo(0,0)
  }
  function own(){
    if(mine)visit(mine);else if(user){if(loading){toast('Загружаем профиль…');return}show('edit')}else open({type:'auth'})
  }
  function switchTo(next:'feed'|'search'|'chat'){
    seq.current++;show(next);setTarget(undefined);setError('');setQuery('');setSearch('');if(next==='chat')talk(undefined);if(next==='feed'||!mine)void load(undefined,undefined,'');window.scrollTo(0,0)
  }
  function write(){
    if(!setup())return
    if(newsOnly){show('post');return}
    void run(async()=>{const q=await call<{count:number;tier:string}>('quota');if(q.count>=quota[q.tier as keyof typeof quota]){toast('Лимит публикаций исчерпан. Удаление постов не возвращает лимит.');return}show('post');window.scrollTo(0,0)})
  }
  if(!user&&!newsOnly)return <div className="stack blank join-hub"><UsersRound size={32} className="lime"/><h3>Сообщество AutoZar1x</h3><p>Общайтесь с водителями, ищите публикации и делитесь опытом.</p><button className="btn primary" onClick={()=>open({type:'auth'})}>Войти</button><button className="btn secondary" onClick={()=>open({type:'auth',register:true})}>Создать аккаунт</button></div>
  return <div className="community stack az-community">
    {!newsOnly&&<div className="az-social-nav">
      <button aria-pressed={mode==='feed'} onClick={()=>switchTo('feed')}>Публикации</button><button aria-pressed={mode==='search'} onClick={()=>switchTo('search')}>Водители</button><button aria-pressed={mode==='chat'} onClick={()=>switchTo('chat')}>Сообщения</button><button aria-pressed={mode==='profile'&&target===mine||mode==='edit'||mode==='custom'} onClick={own}>Мой профиль</button>
    </div>}
    {failure&&<p role="alert">{failure} <button className="text-button" onClick={()=>load(target)}>Повторить</button></p>}
    {mode==='chat'?<Chat to={chat} choose={talk}/>:mode==='search'?<>
      <form className="line-form" onSubmit={e=>{e.preventDefault();void run(async()=>setPeople((await call<{users:Person[]}>('search',{slug:query.trim().replace(/^@/,'')})).users))}}><input aria-label="Поиск водителей" placeholder="Поиск водителей по ID" value={query} onChange={e=>setQuery(e.target.value)} required maxLength={25}/><button className="btn primary" aria-label="Найти"><Search size={18}/></button></form>
      <button className="tool-row az-creator" onClick={()=>visit('zar1x')}><span><b>Открыть профиль создателя</b><small>AutoZar1x</small></span><ArrowRight size={18}/></button>
      {people?.map(p=><button key={p.slug} className="tool-row" onClick={()=>visit(p.slug)}><Identity person={p}/><ArrowRight size={17}/></button>)}{people?.length===0&&<p>Ничего не найдено.</p>}
    </>:mode==='edit'?<Editor initial={profile?.slug===mine?profile:null} done={visit}/>:mode==='custom'&&profile?<Customize profile={profile} done={()=>visit(profile.slug)}/>:mode==='post'?<>
      <button className="text-button" onClick={()=>newsOnly?switchTo('feed'):own()}>← Назад</button><Composer news={newsOnly} done={()=>newsOnly?switchTo('feed'):own()}/>
    </>:<>
      {mode==='profile'&&profile&&<ProfileCard profile={profile} mine={mine} write={write} edit={()=>show('edit')} customize={()=>show('custom')} message={()=>{talk(profile);show('chat');window.scrollTo(0,0)}}/>}
      {mode==='feed'&&<><div className="az-feed-head"><div><h3>{newsOnly?'От создателя':'Публикации водителей'}</h3><small>{newsOnly?'Обновления, объявления и жизнь проекта':'Все опубликованные записи, включая ваши. Старые материалы доступны ниже.'}</small></div>{(!newsOnly||user?.owner)&&<button className="btn primary" onClick={write}><Plus size={17}/>{newsOnly?'Новость':'Пост'}</button>}</div>
      {!newsOnly&&<form className="line-form" onSubmit={e=>{e.preventDefault();setSearch(query);void load(undefined,undefined,query)}}><input placeholder="Поиск постов, текста или номера" aria-label="Поиск постов" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn secondary" aria-label="Найти пост"><Search size={18}/></button></form>}</>}
      {mode==='profile'&&<><h3>{target===mine?'Мои публикации':'Публикации водителя'}</h3><form className="line-form" onSubmit={e=>{e.preventDefault();setSearch(query);void load(target,undefined,query)}}><input placeholder="Поиск в публикациях профиля" aria-label="Поиск в публикациях профиля" value={query} onChange={e=>setQuery(e.target.value)}/><button className="btn secondary" aria-label="Найти пост"><Search size={18}/></button></form></>}
      {!loading&&(!target||profile)&&feed?.posts.map(p=><PostCard key={p.id} post={p} mine={mine} visit={visit} setup={setup} reload={()=>void load(target,undefined,search,true)}/>)}
      {(loading||!feed)&&!failure&&<p role="status">Загружаем…</p>}
      {!loading&&feed&&!feed.posts.length&&<div className="blank"><MessageCircle/><h3>{search?'Ничего не найдено':newsOnly?'Новостей пока нет':'Публикаций пока нет'}</h3><p>{target===mine?'Создайте свой первый пост.':newsOnly?'Здесь будут официальные новости AutoZar1x.':'Новые публикации появятся здесь.'}</p></div>}
      {more&&!loading&&<button className="btn secondary" onClick={()=>load(target,feed?.posts.at(-1)?.id)}>Показать ещё</button>}
    </>}
  </div>
}
