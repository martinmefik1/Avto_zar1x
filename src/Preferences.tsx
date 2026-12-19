import {BadgeCheck as SupportBadge} from './BrandIcons.tsx'
import { SupportIdentity, SupportWarning } from './Support.tsx'
import { useEffect, useState, useRef } from 'react'
import {
  Check,
  ChevronRight,
  ShieldCheck,
  Globe2,
  Palette,
  LockKeyhole,
  Bell,
  HardDrive,
  Headphones,
  FileText,
  KeyRound,
  Smartphone,
  Cookie,
  LogOut,
  UsersRound,
  Monitor,
  MessageCircle,
  RefreshCw,
  ShieldOff,
  Inbox,
  Clock3,
  CheckCircle2,
  X,
  Star,
  Send,
  ScanLine,
  Plus,
  CarFront,
} from './BrandIcons.tsx'
import { useApp, type Popup, type SupportCategory } from './context.ts'
import type { Plan } from '../shared/model.ts'
import { mediaRoot, pagesBuild } from './runtime.ts'
import { Contacts } from './Support.tsx'
import { Field } from './EntryForm.tsx'
import { SupportReset,restoreSupportReset } from './Account.tsx'

const consent = 'az-cookies-v1'
function readPref(name: string) {
  try {
    return (
      sessionStorage.getItem('az_' + name) ||
      document.cookie
        .split('; ')
        .find((x) => x.startsWith('az_' + name + '='))
        ?.split('=')[1]
    )
  } catch {
    return null
  }
}
function setCookie(name: string, v: string) {
  const scope = location.pathname.replace(/[^/]*$/, '')
  document.cookie =
    'az_' +
    name +
    '=' +
    v +
    '; Path=' +
    scope +
    '; Max-Age=' +
    (v ? 15552000 : 0) +
    '; SameSite=Lax' +
    (location.protocol === 'https:' ? '; Secure' : '')
}
function pref(name: string, v: string) {
  sessionStorage.setItem('az_' + name, v)
  if (localStorage.getItem(consent) === 'yes') setCookie(name, v)
  initPrefs()
}
let appearanceTier: Plan|'OWNER'='Free'
const appearanceKeys=['accent','density','corners','background','customAccent'] as const
const accentColors:Record<string,string>={lime:'#bdff4c',blue:'#69acff',violet:'#b194ff',red:'#ff777c',orange:'#ffb257',teal:'#53d4d1',gold:'#ffd36b'}
export function setAppearanceTier(plan:Plan, owner=false){
  appearanceTier=owner?'OWNER':plan
  initPrefs()
}
export function initPrefs() {
  const el = document.documentElement
  el.dataset.motion = readPref('motion') === 'off' ? 'off' : 'on'
  el.dataset.size = readPref('size') === 'big' ? 'big' : 'normal'
  el.lang = readPref('lang') === 'be' ? 'be' : 'ru'
  const full=appearanceTier==='Pro'||appearanceTier==='OWNER'
  const go=full||appearanceTier==='Go'
  const key=readPref('accent')||'lime'
  const custom=readPref('customAccent')||''
  const color=appearanceTier==='OWNER'&&key==='custom'&&/^#[0-9a-f]{6}$/i.test(custom)?custom:go&&(full||['lime','blue','violet'].includes(key))?(accentColors[key]||accentColors.lime):accentColors.lime
  el.style.setProperty('--lime',color)
  el.style.setProperty('--az-accent',color)
  el.dataset.density=full&&readPref('density')==='compact'?'compact':'normal'
  el.dataset.corners=full&&readPref('corners')==='square'?'square':full&&readPref('corners')==='round'?'round':'normal'
  el.dataset.background=appearanceTier==='OWNER'&&readPref('background')==='midnight'?'midnight':full&&readPref('background')==='graphite'?'graphite':'default'
}
initPrefs()
export const legal = (name: string) => mediaRoot + 'legal/' + name + '.html'
export function Cookies({ settings = false }: { settings?: boolean }) {
  const [state, set] = useState(() => localStorage.getItem(consent))
  if (!settings && state) return null
  function choose(value: string) {
    set(value)
    localStorage.setItem(consent, value)
    for (const name of ['lang', 'motion', 'size',...appearanceKeys]) {
      const now = readPref(name)
      if (now) sessionStorage.setItem('az_' + name, now)
      setCookie(
        name,
        value === 'yes' ? now || '' : '',
      )
    }
  }
  return (
    <aside className={settings ? 'cookie-box' : 'cookie-box cookie-float'} aria-label="Настройки cookie">
      <strong>
        <Cookie size={19} /> Настройки cookie
      </strong>
      <p>
        Запомнить язык, размер текста и анимации на 180 дней? Без этих cookie настройки действуют до
        закрытия вкладки. Для входа используется хранилище браузера.{' '}
        <a target="_blank" rel="noreferrer" href={legal('privacy')}>
          Подробнее
        </a>
      </p>
      <div>
        <button className="btn secondary" aria-pressed={state === 'no'} onClick={() => choose('no')}>
          Только необходимые
        </button>
        <button className="btn primary" aria-pressed={state === 'yes'} onClick={() => choose('yes')}>
          Разрешить
        </button>
      </div>
    </aside>
  )
}
const settings = [
  ['security', 'Безопасность', ShieldCheck, '#20a97a'],
  ['devices', 'Устройства и входы', Smartphone, '#4e86ff'],
  ['privacy', 'Конфиденциальность', LockKeyhole, '#9b69f7'],
  ['bell', 'Уведомления', Bell, '#ee535f'],
  ['appearance', 'Оформление', Palette, '#de7e33'],
  ['language', 'Язык', Globe2, '#119dcc'],
  ['backup', 'Данные и резервные копии', HardDrive, '#6582d6'],
  ['support', 'Поддержка', Headphones, '#4698db'],
  ['organization', 'Об организации', CarFront, '#739b8d'],
  ['legal', 'Документы и cookie', FileText, '#6f7a94'],
] as const
export function SettingsRows() {
  const { user, open } = useApp()
  return (
    <div className="settings-sections">
      {settings.map(
        ([type, name, Icon, bg]) =>
          !(['security', 'devices', 'privacy'].includes(type) && (!user || !pagesBuild)) &&
          !(type === 'bell' && !user) && (
            <button key={type} onClick={() => open({ type } as Popup)}>
              <i style={{ background: bg }}>
                <Icon size={18} />
              </i>
              <b>{name}</b>
              {type === 'language' && (
                <small>{document.documentElement.lang === 'be' ? 'Беларуская' : 'Русский'}</small>
              )}
              <ChevronRight size={17} />
            </button>
          ),
      )}
    </div>
  )
}
export function Choices({ language = false }: { language?: boolean }) {
  const [, redraw] = useState(0)
  const {plan,user,open}=useApp()
  const full=plan==='Pro'||!!user?.owner
  const go=full||plan==='Go'
  function change(k: string, v: string) {
    pref(k, v)
    redraw((n) => n + 1)
    if (k === 'lang') location.reload()
  }
  const option = (k: string, v: string, label: string, def: string) => (
    <button key={v} aria-pressed={(readPref(k) || def) === v} onClick={() => change(k, v)}>
      {label}
      {(readPref(k) || def) === v && <Check size={18} />}
    </button>
  )
  return (
    <div className="options stack">
      {language ? (
        <>
          <div>
            {option('lang', 'ru', 'Русский', 'ru')}
            {option('lang', 'be', 'Беларуская', 'ru')}
          </div>
          <small>
            Язык интерфейса изменится после автоматической перезагрузки. Записи, документы и сообщения
            останутся на языке оригинала.
          </small>
        </>
      ) : (
        <>
          <b>Анимации</b>
          <div>
            {option('motion', 'on', 'Плавные переходы', 'on')}
            {option('motion', 'off', 'Без анимаций', 'on')}
          </div>
          <b>Размер текста</b>
          <div>
            {option('size', 'normal', 'Обычный', 'normal')}
            {option('size', 'big', 'Увеличенный', 'normal')}
          </div>
          <div className="az-appearance-preview"><span>Предпросмотр</span><strong>AutoZar1x</strong><small>Ваш стиль, ваш автомобиль</small><span className="btn primary">Основная кнопка</span></div>
          <b>Акцентный цвет · Go</b>
          {go?<div className="az-appearance-colors">{Object.entries(accentColors).filter(([k])=>full||['lime','blue','violet'].includes(k)).map(([k,color])=><button key={k} aria-label={k} title={k} aria-pressed={(readPref('accent')||'lime')===k} style={{background:color}} onClick={()=>change('accent',k)}>{(readPref('accent')||'lime')===k&&<Check size={18}/>}</button>)}</div>:<button className="btn secondary" onClick={()=>open({type:'pro',tier:'Go'})}>Открыть настройки Go</button>}
          <b>Расширенное оформление · Pro</b>
          {full?<><small>Плотность интерфейса</small><div>{option('density','normal','Стандартная','normal')}{option('density','compact','Компактная','normal')}</div><small>Форма карточек</small><div>{option('corners','normal','Стандартная','normal')}{option('corners','square','Строгая','normal')}{option('corners','round','Мягкая','normal')}</div><small>Фон</small><div>{option('background','default','Классический','default')}{option('background','graphite','Графитовый','default')}</div></>:<button className="btn secondary" onClick={()=>open({type:'pro',tier:'Pro'})}>Открыть настройки Pro</button>}
          {user?.owner&&<><b>Эксклюзивно для OWNER</b><div>{option('background','midnight','Ночной фон','default')}</div><Field title="Свой акцентный цвет"><input type="color" value={/^#[0-9a-f]{6}$/i.test(readPref('customAccent')||'')?readPref('customAccent')!:'#bdff4c'} onChange={e=>{pref('customAccent',e.target.value);change('accent','custom')}}/></Field><small>Произвольный цвет для интерфейса владельца.</small></>}
          <button className="text-button" onClick={()=>{for(const k of appearanceKeys)pref(k,'');redraw(n=>n+1)}}>Сбросить оформление</button><small>Оформление сохраняется на этом устройстве. После окончания тарифа недоступные параметры отключаются.</small>
        </>
      )}
    </div>
  )
}
export function Organization(){
 return <section className="az-org stack"><div className="az-org-identity"><img src={mediaRoot+'icon.svg'} width="76" height="76" alt="Логотип AutoZar1x"/><div><h2>AutoZar1x</h2><p>Автомобильный сервис и сообщество</p></div></div><dl className="az-org-details"><div><dt>Исполнитель и оператор сервиса</dt><dd>Шевченко Андрей Евгеньевич</dd></div><div><dt>Правовой статус</dt><dd>Плательщик налога на профессиональный доход (самозанятый)</dd></div><div><dt>ИНН</dt><dd>500124268460</dd></div><div><dt>Адрес для обращений</dt><dd>Россия, Московская область, г. Балашиха, ул. Свердлова, д. 38</dd></div><div><dt>Электронная почта</dt><dd><a href="mailto:autozar1x.support@gmail.com">autozar1x.support@gmail.com</a></dd></div><div><dt>Официальный сайт</dt><dd><a href="https://autozar1x.ru">autozar1x.ru</a></dd></div></dl><div className="settings-sections"><a href={legal('offer')} target="_blank" rel="noreferrer"><FileText size={19}/> Публичная оферта <ChevronRight size={16}/></a><a href={legal('privacy')} target="_blank" rel="noreferrer"><ShieldCheck size={19}/> Политика обработки данных <ChevronRight size={16}/></a></div></section>
}
export function Docs() {
  const {open}=useApp()
  return (
    <div className="stack">
      <div className="settings-sections">
        <button onClick={()=>open({type:'organization'})}><CarFront size={19}/> Об организации <ChevronRight size={16}/></button>
        {(
          [
            ['offer', 'Публичная оферта'],
            ['privacy', 'Политика обработки данных'],
            ['consent', 'Согласие на обработку данных'],
            ['sharing', 'Согласие на публикацию профиля'],
          ] as const
        ).map(([id, title]) => (
          <a key={id} href={legal(id)} target="_blank" rel="noreferrer">
            <FileText size={19} />
            {title}
            <ChevronRight size={16} />
          </a>
        ))}
      </div>
      <Cookies settings />
      <details className="legal-credit">
        <summary>Лицензии и материалы</summary>
        <p>
          3D-модель автомобиля для обложки —{' '}
          <a
            href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept"
            target="_blank"
            rel="noreferrer"
          >
            Car Concept
          </a>
          , Eric Chadwick © 2024 Darmstadt Graphics Group GmbH,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          . Адаптация модели, свет и материалы AutoZar1x.
        </p>
        <p>
          Списки VPN — X4BNet. Данные сетей —{' '}
          <a href="https://www.iplocate.io" target="_blank" rel="noreferrer">
            IPLocate.io
          </a>
          .
        </p>
      </details>
    </div>
  )
}
type SupportTicket={ticket:string;case_code:string;kind:string;state:string;created_at:string;closed_at?:string;rating?:number;web?:boolean}
type SupportMessage={id:number;direction:'customer'|'operator';body:string;created_at:string}
function MySupportCases({initialCategory,onReset}:{initialCategory?:SupportCategory;onReset:()=>void}){
  const [category,setCategory]=useState<Exclude<SupportCategory,'reset'>|''>(initialCategory==='support'||initialCategory==='vag'?initialCategory:'')
  const [creating,setCreating]=useState(!!initialCategory)
  const [ratingDraft,setRatingDraft]=useState('')
  const [tickets,setTickets]=useState<SupportTicket[]>([])
  const [availability,setAvailability]=useState('')
  const [selected,setSelected]=useState('')
  const [messages,setMessages]=useState<SupportMessage[]>([])
  const [loading,setLoading]=useState(true)
  const [historyLoading,setHistoryLoading]=useState(false)
  const [historyError,setHistoryError]=useState('')
  const [error,setError]=useState('')
  const [draft,setDraft]=useState('')
  const nonce=useRef<{text:string;ticket:string;kind:string;id:string}|null>(null)
  const threadRef=useRef<HTMLDivElement>(null)
  const [busy,setBusy]=useState(false)
  const [refresh,setRefresh]=useState(0)
  const [filter,setFilter]=useState<'all'|'active'|'closed'>('all')
  const activeTicket=(t:SupportTicket)=>t.state==='pending'||t.state==='accepted'
  const activeCount=tickets.filter(activeTicket).length
  const finishedCount=tickets.length-activeCount
  const visible=tickets.filter(t=>filter==='all'||(filter==='active'?activeTicket(t):!activeTicket(t)))
  const current=tickets.find(t=>t.ticket===selected)
  const matching=tickets.find(t=>t.web&&activeTicket(t)&&t.kind===category)
  const liveChat=!!current?.web&&activeTicket(current)
  useEffect(()=>{
    let active=true,running=false
    const load=async()=>{
      if(running)return
      running=true
      try{
        const c=await import('./cloud.ts')
        const result=await c.supportCenter<{rows:SupportTicket[];availability:string}>('list')
        if(active){setTickets(result.rows||[]);setAvailability(result.availability);setError('')}
      }catch{if(active)setError('Не удалось загрузить обращения.')}
      finally{running=false;if(active)setLoading(false)}
    }
    void load()
    const timer=window.setInterval(()=>{if(!document.hidden)void load()},7000)
    return()=>{active=false;clearInterval(timer)}
  },[refresh])
  useEffect(()=>{
    setHistoryError('')
    if(!selected){setHistoryLoading(false);return}
    setHistoryLoading(true)
    let active=true,running=false
    const load=async()=>{
      if(running)return
      running=true
      try{
        const c=await import('./cloud.ts')
        const r=await c.supportCenter<{rows:SupportMessage[]}>('history',{ticket:selected})
        if(active){setMessages(r.rows||[]);setHistoryError('')}
      }catch{if(active)setHistoryError('Не удалось открыть переписку.')}
      finally{running=false;if(active)setHistoryLoading(false)}
    }
    void load()
    const timer=window.setInterval(()=>{if(!document.hidden)void load()},3000)
    return()=>{active=false;clearInterval(timer)}
  },[selected,refresh])
  useEffect(()=>{setMessages([]);setDraft('');setRatingDraft('');nonce.current=null},[selected])
  useEffect(()=>{const el=threadRef.current;if(el&&el.scrollHeight-el.scrollTop-el.clientHeight<200)el.scrollTop=el.scrollHeight},[messages])
  const sendMessage=async()=>{
    const body=draft.trim()
    if(!body||busy)return
    const target=liveChat?selected:matching?.ticket||''
    if(!nonce.current||nonce.current.text!==body||nonce.current.ticket!==target||nonce.current.kind!==(category||'support'))nonce.current={text:body,ticket:target,kind:category||'support',id:crypto.randomUUID()}
    setBusy(true);setError('')
    try{
      const c=await import('./cloud.ts')
      const r=await c.supportCenter<{ticket:string}>('send',{text:body,kind:category||'support',nonce:nonce.current.id,...(target?{ticket:target}:{})})
      setDraft('');nonce.current=null;setCreating(false);setFilter('all');setSelected(r.ticket);setRefresh(x=>x+1)
      window.setTimeout(()=>{const el=threadRef.current;if(el)el.scrollTop=el.scrollHeight},200)
    }catch(e){setError(e instanceof Error?e.message:'Не удалось отправить сообщение. Попробуйте ещё раз.')}
    finally{setBusy(false)}
  }
  const composer=(first=false)=><form className={'az-web-compose'+(first?' first':'')} onSubmit={e=>{e.preventDefault();void sendMessage()}}>
    <label className="az-web-input-label" htmlFor="az-support-message">{first?(category==='vag'?'Марка, модель, год и симптомы':'Опишите вашу проблему'):'Ваше сообщение'}</label>
    <textarea id="az-support-message" onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!busy&&draft.trim())e.currentTarget.form?.requestSubmit()}}} value={draft} maxLength={3200} rows={first?3:2} placeholder={first?(category==='vag'?'Например: Škoda Octavia, 2016, проверка DSG':'Чем можем помочь?'):'Напишите сообщение…'} onChange={e=>setDraft(e.target.value)} disabled={busy}/>
    <div className="az-web-compose-actions"><small>{draft.length}/3200</small><button className="btn primary" type="submit" disabled={busy||!draft.trim()}><Send size={18}/>{busy?'Отправляем…':'Отправить'}</button></div>
  </form>
  const rate=async(ticket:string,rating:number)=>{
    setBusy(true)
    try{const c=await import('./cloud.ts');await c.supportCenter('rate',{ticket,rating});setRefresh(x=>x+1)}
    catch{setError('Не удалось сохранить оценку.')}
    finally{setBusy(false)}
  }
  const status=(s:string)=>s==='pending'?'Ожидает специалиста':s==='accepted'?'В работе':s==='closed'?'Завершено':'Отклонено'
  const subject=(t:SupportTicket)=>t.kind==='vag'?'Ремонт и диагностика':t.kind==='reset'?'Восстановление доступа':'Поддержка AutoZar1x'
  const changeFilter=(value:typeof filter)=>{setFilter(value);setSelected('')}
  return <section className="az-support-center az-desk-v2">
    <div className="az-desk-heading"><div className="az-desk-title"><span className="az-desk-title-icon"><Headphones size={24}/></span><div><h3>Мои обращения</h3><small>Центр поддержки AutoZar1x</small></div></div><span className={'az-desk-status '+(availability==='online'?'online':'')}><i/>{availability==='online'?'Онлайн':availability==='break'?'Перерыв':availability==='offline'?'Офлайн':'Проверка…'}</span></div>
    <div className="az-desk-summary">
      <div><span className="az-desk-stat-icon active"><Clock3 size={18}/></span><div><small>Активные</small><strong>{loading?'—':activeCount}</strong></div></div>
      <div><span className="az-desk-stat-icon done"><CheckCircle2 size={18}/></span><div><small>Завершённые</small><strong>{loading?'—':finishedCount}</strong></div></div>
    </div>
    <div className="az-desk-create">
      {!creating?<button className="btn primary full" disabled={loading||busy} onClick={()=>{setSelected('');setCategory('');setCreating(true);requestAnimationFrame(()=>document.querySelector('.az-category-heading')?.scrollIntoView({block:'start'}))}}><Plus size={19}/> Создать обращение</button>:<>
      <div className="az-category-heading"><strong>{category?'Новое обращение':'Выберите категорию'}</strong><button className="az-desk-refresh" aria-label="Отменить создание" onClick={()=>{setCreating(false);setCategory('');setDraft('')}}><X size={18}/></button></div>
      {!category?<div className="az-support-categories">{([{id:'support',name:'Обычное обращение',hint:'Вопросы по сайту и аккаунту',Icon:MessageCircle},{id:'reset',name:'Сброс пароля',hint:'Защищённое восстановление доступа',Icon:KeyRound},{id:'vag',name:'Запись на диагностику',hint:'Volkswagen, Audi, Škoda, SEAT',Icon:ScanLine}] as const).map(item=><button key={item.id} className={'az-support-category category-'+item.id} onClick={()=>{if(item.id==='reset')onReset();else setCategory(item.id)}}><span><item.Icon size={23}/></span><div><strong>{item.name}</strong><small>{item.hint}</small></div><ChevronRight size={17}/></button>)}</div>:<><button className="text-button" onClick={()=>{setCategory('');setDraft('')}}>‹ Изменить категорию · {category==='vag'?'Диагностика':'Обычное обращение'}</button>{matching?<button className="btn primary full" onClick={()=>{setCreating(false);setFilter('all');setSelected(matching.ticket)}}><MessageCircle size={19}/> Продолжить активный диалог</button>:composer(true)}</>}
      </>}
    </div>
    {error&&<p role="alert" className="az-desk-error">{error}</p>}
    <div className="az-desk-toolbar"><strong>История обращений</strong><button className="az-desk-refresh" aria-label="Обновить обращения" title="Обновить" onClick={()=>setRefresh(x=>x+1)}><RefreshCw size={17}/></button></div>
    <div className="az-desk-filters" aria-label="Фильтр обращений">
      {([{key:'all',label:'Все'},{key:'active',label:'Активные'},{key:'closed',label:'Завершённые'}] as const).map(item=><button key={item.key} aria-pressed={filter===item.key} onClick={()=>changeFilter(item.key)}>{item.label}</button>)}
    </div>
    {loading?<div className="az-desk-empty" role="status"><RefreshCw size={24}/><strong>Загружаем историю…</strong></div>:!visible.length?<div className="az-desk-empty"><span><Inbox size={27}/></span><strong>{filter==='all'?'Обращений пока нет':filter==='active'?'Нет активных обращений':'Нет завершённых обращений'}</strong><p>{filter==='all'?'Ваши диалоги с поддержкой будут появляться здесь.':'Выберите другой фильтр, чтобы посмотреть историю.'}</p></div>:<div className="az-desk-list">{visible.map(t=><button key={t.ticket} className="az-desk-ticket" aria-expanded={selected===t.ticket} onClick={()=>{setCreating(false);setCategory('');setSelected(selected===t.ticket?'':t.ticket)}}><span className={'az-desk-ticket-icon '+(activeTicket(t)?'active':'done')}>{activeTicket(t)?<MessageCircle size={19}/>:<CheckCircle2 size={19}/>}</span><span className="az-desk-ticket-info"><strong>{subject(t)}</strong><small>{t.web?'Чат на сайте':'История'} · {new Date(t.created_at).toLocaleDateString('ru-RU')}</small></span><b className={'az-desk-ticket-state state-'+t.state}>{status(t.state)}</b><ChevronRight size={16} className="az-desk-ticket-chevron"/></button>)}</div>}
    {current&&<div className="az-desk-thread">
      <div className="az-desk-thread-head"><div><strong>{subject(current)}</strong><small>{status(current.state)}</small></div><button className="az-desk-refresh" aria-label="Закрыть переписку" onClick={()=>setSelected('')}><X size={17}/></button></div>
      <div className="az-desk-messages" ref={threadRef} aria-label="Переписка с поддержкой">
        {historyLoading?<small>Загружаем переписку…</small>:historyError?<p role="alert" className="az-desk-error">{historyError}</p>:messages.length?messages.map(m=><div key={m.id} className={'az-desk-message '+(m.direction==='customer'?'customer':'operator')}><small>{m.direction==='customer'?'Вы':<span className="az-verified-line">Поддержка <SupportBadge size={15}/></span>}</small><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString('ru-RU')}</time></div>):<small>Сообщений пока нет.</small>}
      </div>
      {current.state==='closed'&&(current.rating?<div className="az-desk-rated"><Star size={19} fill="currentColor"/> Ваша оценка: {current.rating} из 5</div>:<div className="az-desk-rating"><strong>Как прошёл диалог?</strong><small>Напишите одну цифру от 1 до 5</small><form className="az-rating-input" onSubmit={e=>{e.preventDefault();if(/^[1-5]$/.test(ratingDraft))void rate(current.ticket,Number(ratingDraft))}}><input aria-label="Оценка от 1 до 5" inputMode="numeric" maxLength={1} placeholder="1–5" value={ratingDraft} onChange={e=>setRatingDraft(e.target.value.replace(/[^1-5]/g,''))}/><button type="submit" className="btn primary" disabled={busy||!ratingDraft}><Send size={16}/> Отправить</button></form></div>)}
      {liveChat?composer():activeTicket(current)&&<small className="az-desk-continue"><MessageCircle size={15}/> Это прежний диалог в Telegram. Новые обращения доступны в чате сайта.</small>}
    </div>}
  </section>
}
export function SupportPage({full=false,initialCategory}:{full?:boolean;initialCategory?:SupportCategory}) {
  const { open, user } = useApp()
  const [resetMode,setResetMode]=useState(initialCategory==='reset')
  if(resetMode)return <div className="az-support-recovery"><button className="text-button" onClick={()=>setResetMode(false)}>‹ Все обращения</button><SupportReset/></div>
  return (
    <div className={'support-screen stack' + (full ? ' full-support' : '')}>
      <div className="az-support-sidebar"><div className="support-feature">
        {restoreSupportReset()?.web&&<button className="btn primary full" onClick={()=>setResetMode(true)}>Вернуться в чат восстановления</button>}
        <SupportIdentity/>
        <h2>Официальная поддержка AutoZar1x</h2>
        <SupportWarning/>
        <p>Напишите в чат на сайте. Для вопроса по оплате укажите дату и тариф. Ответы специалиста и история сохраняются в личном кабинете.</p>
        <Contacts chat={false}/>
        {pagesBuild&&!user&&<button className="btn primary full" onClick={()=>open({type:'auth'})}><MessageCircle size={18}/> Войти и написать в чат</button>}
        {pagesBuild&&<button className="btn secondary full" onClick={()=>setResetMode(true)}><KeyRound size={18}/> Сбросить пароль через поддержку</button>}
      </div>
      <div className="faq">
        <h3>Частые вопросы</h3>
        {[
          [
            'Платёж прошёл, где подписка?',
            'В разделе «Тарифы и промокоды» нажмите «Обновить статус». Если деньги списаны, не платите повторно. Напишите нам.',
          ],
          [
            'Как восстановить доступ?',
            'Выберите «Войти», затем «Забыли пароль?». Подойдёт кодовое слово или резервный код. Если оба утеряны, свяжитесь с поддержкой.',
          ],
          [
            'Как включить уведомления на iPhone?',
            'В Safari нажмите «Поделиться» и «На экран Домой». Откройте приложение с иконки и нажмите на колокольчик.',
          ],
          [
            'Как убрать фото из сообщества?',
            'В разделе «Конфиденциальность» отключите показ фото. Это не удалит фото из личного гаража.',
          ],
          [
            'Почему сайт просит выключить VPN?',
            'Сервис рассчитан на водителей России и Беларуси. Отключите VPN и обновите страницу. При ошибке сообщите нам своего оператора связи.',
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <button className="text-button" onClick={() => open({ type: 'legal' })}>
          Документы и cookie <ChevronRight size={17} />
        </button>
      </div>
      <small>Не отправляйте пароли, данные карты, кодовые слова и резервные коды.</small></div>
      {pagesBuild&&user&&<MySupportCases key={user.id} initialCategory={initialCategory} onReset={()=>setResetMode(true)}/>}
    </div>
  )
}
type SecurityData = {
  word: boolean
  sessions: { device: string; last: string; started: string; current: boolean }[]
}
function when(v: string) {
  return new Date(v).toLocaleString(document.documentElement.lang === 'be' ? 'be-BY' : 'ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
function OwnerMfa(){
  const {run,busy,toast}=useApp()
  const [enabled,setEnabled]=useState<boolean>()
  const [statusError,setStatusError]=useState(false)
  const [setup,setSetup]=useState<{id:string;secret:string;qr:string}>()
  const [otp,setOtp]=useState('')
  function load(){setStatusError(false);void import('./cloud.ts').then(c=>c.ownerMfaStatus()).then(setEnabled).catch(()=>setStatusError(true))}
  useEffect(load,[])
  return <section className="secure-box stack az-mfa az-mfa-panel">
    <div className="az-mfa-heading"><span className="az-mfa-icon"><ShieldCheck size={26}/></span><div><h3>Двухфакторная защита</h3><span className={'az-mfa-status'+(enabled?' is-on':'')}>{enabled===undefined?'Проверяем статус':enabled?'Защита включена':'Рекомендуем подключить'}</span></div></div>
    <p>{enabled?'Ваш аккаунт защищён дополнительным кодом. При новом входе откройте приложение-аутентификатор.':'Защитите аккаунт даже в случае утечки пароля. Подключение бесплатно и займёт несколько шагов.'}</p>
    {statusError&&<button type="button" className="btn secondary full" onClick={load}>Повторить проверку</button>}
    {enabled===false&&!setup&&<button className="btn primary full" disabled={busy} onClick={()=>void run(async()=>{setSetup(await (await import('./cloud.ts')).ownerMfaEnroll())})}><LockKeyhole size={18}/> Подключить защиту</button>}
    {setup&&<form className="stack az-mfa-setup" onSubmit={e=>{e.preventDefault();void run(async()=>{await (await import('./cloud.ts')).ownerMfaConfirm(setup.id,otp);setSetup(undefined);setOtp('');setEnabled(true);window.dispatchEvent(new Event('az-mfa-enabled'));toast('Двухфакторная защита активирована')})}}>
      <div className="az-mfa-step"><b>01</b><div><strong>Добавьте AutoZar1x в аутентификатор</strong><small>Отсканируйте QR-код или скопируйте ключ в «Пароли» на iPhone, Google Authenticator или другое приложение.</small></div></div>
      <div className="az-mfa-qr"><img src={setup.qr} alt="QR-код настройки аутентификатора"/></div>
      <code className="az-mfa-secret">{setup.secret}</code>
      <button type="button" className="btn secondary full" onClick={()=>void navigator.clipboard.writeText(setup.secret).then(()=>toast('Ключ скопирован')).catch(()=>toast('Не удалось скопировать. Выделите ключ вручную.'))}>Скопировать ключ настройки</button>
      <small>Никому не передавайте QR-код и ключ. Храните резервную копию в защищённом месте.</small>
      <div className="az-mfa-step"><b>02</b><div><strong>Подтвердите настройку</strong><small>Введите текущий шестизначный код из приложения.</small></div></div>
      <Field title="Одноразовый код"><input className="az-mfa-otp" value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,'').slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required/></Field>
      <button className="btn primary full" disabled={busy||otp.length!==6}>Включить защиту</button>
      <button type="button" className="text-button center" disabled={busy} onClick={()=>void run(async()=>{await (await import('./cloud.ts')).cancelMfaSetup(setup.id);setSetup(undefined);setOtp('')})}>Отменить настройку</button>
    </form>}
  </section>
}
export function MfaPrompt(){
  const {user,open}=useApp()
  const [show,setShow]=useState(false)
  const id=user?.id
  useEffect(()=>{setShow(false);if(!pagesBuild||!id)return;let live=true;const key='az-mfa-skip-'+id
    if(sessionStorage.getItem(key))return
    void import('./cloud.ts').then(c=>c.ownerMfaStatus()).then(on=>{if(live)setShow(!on)}).catch(()=>{})
    const hide=()=>setShow(false);window.addEventListener('az-mfa-enabled',hide)
    return()=>{live=false;window.removeEventListener('az-mfa-enabled',hide)}
  },[id])
  if(!show||!id)return null
  return <aside className="az-mfa-prompt"><span className="az-mfa-icon"><ShieldCheck size={24}/></span><div><strong>Защитите свой аккаунт</strong><p>Добавьте одноразовый код для безопасного входа.</p><div className="az-mfa-actions"><button className="btn primary" onClick={()=>open({type:'security'})}>Подключить 2FA</button><button className="text-button" onClick={()=>{sessionStorage.setItem('az-mfa-skip-'+id,'1');setShow(false)}}>Не сейчас</button></div></div></aside>
}
export function Security({ devices = false }: { devices?: boolean }) {
  const { user, run, busy, open, toast } = useApp()
  const [data, set] = useState<SecurityData>()
  const [emailHint, mask] = useState(
    () => (user?.id && localStorage.getItem('az-mask-' + user.id)) || user?.email,
  )
  const [error, setError] = useState('')
  function load() {
    import('./cloud.ts')
      .then((c) => c.social<SecurityData>('security'))
      .then(set)
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])
  if (!user) return null
  if (devices)
    return (
      <div className="stack">
        <h3>Активные сеансы</h3>
        {data?.sessions.map((s, i) => (
          <div className="device-row" key={i}>
            {/iOS|Android/.test(s.device) ? <Smartphone /> : <Monitor />}
            <div>
              <b>{s.device}</b>
              {s.current && <strong> · Это устройство</strong>}
              <small>Вход {when(s.started)}</small>
              <small>Обновление {when(s.last)}</small>
            </div>
          </div>
        ))}
        {error || (!data && 'Проверяем устройства…')}
        {data?.sessions.some((s) => !s.current) && (
          <button
            disabled={busy}
            className="btn secondary"
            onClick={() =>
              run(async () => {
                await (await import('./cloud.ts')).signOutOthers()
                load()
                toast('Другие сеансы завершены')
              })
            }
          >
            <LogOut size={18} />
            Завершить другие сеансы
          </button>
        )}
      </div>
    )
  function submit(e: React.FormEvent<HTMLFormElement>, isWord: boolean) {
    e.preventDefault()
    const form = e.currentTarget,
      d = new FormData(form)
    const phrase = String(d.get('phrase') || '')
    void run(async () => {
      const c = await import('./cloud.ts')
      const code = isWord ? await c.setWord(phrase, String(d.get('code'))) : await c.recoveryCode(phrase)
      form.reset()
      open({ type: 'recovery', code })
      toast(
        isWord
          ? 'Фраза изменена. Сохраните новый резервный код.'
          : 'Новый код готов. Старый больше не действует.',
      )
    })
  }
  return (
    <div className="stack security">
      <div className="device-row">
        <ShieldCheck />
        <div>
          <b>Почта для входа</b>
          <small>{emailHint || 'Маска адреса появится при следующем входе по паролю.'}</small>
        </div>
      </div>
      <button className="tool-row card" onClick={() => open({ type: 'devices' })}>
        <Smartphone />
        <span>Устройства и входы</span>
        <ChevronRight size={18} />
      </button>
      {error && <p>{error}</p>}
      {pagesBuild&&<OwnerMfa/>}
      <details className="secure-box password-change">
        <summary>
          <LockKeyhole /> Изменить пароль
        </summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget,
              d = new FormData(form),
              password = String(d.get('password')),
              next = String(d.get('new'))
            if (next !== d.get('repeat')) return toast('Пароли не совпадают. Повторите пароль.')
            if (next === password) return toast('Новый пароль должен отличаться от текущего.')
            void run(async () => {
              const hint = await (
                await import('./cloud.ts')
              ).changePassword(String(d.get('email')), password, next)
              mask(hint)
              form.reset()
              form.closest('details')?.removeAttribute('open')
              load()
              toast('Пароль изменён. Другие сеансы завершены.')
            })
          }}
        >
          <p>Подтвердите текущий пароль. На других устройствах потребуется войти заново.</p>
          <Field title="Электронная почта">
            <input
              type="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              maxLength={240}
              required
            />
          </Field>
          <Field title="Текущий пароль">
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          {user.owner&&<button type="button" className="btn secondary" onClick={e=>{const form=e.currentTarget.form;if(!form)return;const value=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')+'!Az9';const a=form.elements.namedItem('new') as HTMLInputElement,b=form.elements.namedItem('repeat') as HTMLInputElement;a.value=value;b.value=value;a.type='text';void navigator.clipboard.writeText(value).then(()=>toast('Новый пароль скопирован. Сохраните его перед сменой.')).catch(()=>toast('Сохраните новый пароль из поля перед сменой.'))}}>Создать сложный пароль</button>}
          <Field title="Новый пароль">
            <input
              type="password"
              name="new"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          <Field title="Повторите пароль">
            <input
              type="password"
              name="repeat"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          <button className="btn primary" disabled={busy}>
            Изменить пароль
          </button>
        </form>
      </details>
      <details className="secure-box">
        <summary>
          <KeyRound /> {data?.word === false ? 'Задать кодовое слово' : 'Изменить кодовое слово'}
        </summary>
        <form className="stack" onSubmit={(e) => submit(e, true)}>
          <p>Укажите действующий резервный код. После смены фразы выдадим новый код взамен старого.</p>
          <Field title="Резервный код">
            <input required type="password" autoComplete="off" name="code" maxLength={60} />
          </Field>
          <Field title="Новое кодовое слово">
            <input
              required
              type="password"
              name="phrase"
              placeholder="От 5 символов"
              autoComplete="off"
              minLength={5}
              maxLength={128}
            />
          </Field>
          <button className="btn primary" disabled={busy}>
            Сохранить фразу
          </button>
        </form>
      </details>
      <details className="secure-box">
        <summary>
          <RefreshCw /> Новый резервный код
        </summary>
        <form className="stack" onSubmit={(e) => submit(e, false)}>
          <p>Старый код перестанет действовать. Подтвердите обновление кодовым словом.</p>
          <Field title="Кодовое слово">
            <input
              required
              name="phrase"
              autoComplete="off"
              type="password"
              minLength={5}
              maxLength={128}
            />
          </Field>
          <button disabled={busy} className="btn secondary">
            Выпустить новый код
          </button>
        </form>
      </details>
      <p>
        Для восстановления забытого пароля выйдите из аккаунта и выберите «Забыли пароль?». Если потеряли
        оба способа восстановления, напишите в поддержку.
      </p>
      {pagesBuild&&<button className="btn secondary full" onClick={()=>open({type:'support',category:'reset'})}><KeyRound size={18}/> Сбросить пароль через поддержку</button>}
      <button className="text-button" onClick={() => open({ type: 'support' })}>
        Связаться с поддержкой
      </button>
    </div>
  )
}
type PrivacyData = { mode: string; mine?: string; photo: boolean }
export function Privacy() {
  const { pro, garage, go, run, open, toast, busy } = useApp()
  const [data, set] = useState<PrivacyData>()
  const [error, warn] = useState('')
  function load() {
    warn('')
    import('./cloud.ts')
      .then((c) => c.social<PrivacyData>('privacy'))
      .then(set)
      .catch((e) => warn(e.message))
  }
  useEffect(load, [])
  if (error)
    return (
      <p role="alert">
        {error}{' '}
        <button className="text-button" onClick={load}>
          Повторить
        </button>
      </p>
    )
  if (!data) return <p>Загружаем настройки…</p>
  return (
    <div className="stack options">
      <h3>
        Кто может мне писать <em>PRO</em>
      </h3>
      <div>
        {[
          ['all', 'Все участники'],
          ['known', 'Те, кому я уже писал'],
          ['none', 'Никто'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            disabled={busy}
            aria-pressed={data.mode === mode}
            onClick={() =>
              pro
                ? run(async () => {
                    await (await import('./cloud.ts')).social('setPrivacy', { mode })
                    set({ ...data, mode })
                    toast('Настройки сохранены')
                  })
                : open({ type: 'pro', tier: 'Pro' })
            }
          >
            <MessageCircle size={17} />
            {label}
            {mode === data.mode && <Check size={17} />}
          </button>
        ))}
      </div>
      <small>Настройка доступна с Pro. Заблокировать собеседника в переписке можно бесплатно.</small>
      <h3>Фото в сообществе</h3>
      {data.mine && (garage.profile?.avatar || data.photo) ? (
        <>
          <p>
            {data.photo
              ? 'Участники видят фото в профиле, поиске, постах и комментариях.'
              : 'Можно показать фото профиля всем участникам сообщества.'}
          </p>
          <a className="text-button" href={legal('sharing')} target="_blank" rel="noreferrer">
            Условия публикации фото
          </a>
          <button
            disabled={busy}
            className="btn secondary"
            onClick={() =>
              run(async () => {
                await (
                  await import('./cloud.ts')
                ).social('picture', { photo: data.photo ? null : garage.profile?.avatar, share: 'yes' })
                set({ ...data, photo: !data.photo })
                toast(data.photo ? 'Фото скрыто' : 'Фото опубликовано')
              })
            }
          >
            {data.photo ? <ShieldOff /> : <UsersRound />}
            {data.photo ? 'Скрыть фото' : 'Разрешаю показывать фото'}
          </button>
        </>
      ) : (
        <button
          className="btn secondary"
          onClick={() => (data.mine ? open({ type: 'editProfile', editing: true }) : go('community'))}
        >
          {data.mine ? 'Добавить фото' : 'Создать публичный профиль'}
        </button>
      )}
    </div>
  )
}
