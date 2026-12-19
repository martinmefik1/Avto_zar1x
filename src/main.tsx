import {DesktopBar} from './Desktop.tsx'
import { StaffAlerts } from './StaffAlerts.tsx'
import { createRoot } from 'react-dom/client'
import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  UsersRound,
  ArrowLeftRight,
  PanelsTopLeft,
  MessageCircle,
  Radio,
  UserRound,
  History,
  BellOff,
  Newspaper,
  Search,
  Headphones,
  Compass,
  ShieldAlert,
  Bell,
  Check,
  X,
  BookOpen,
  CarFront,
  ChevronDown,
  ChevronRight,
  MapPinned,
  LayoutGrid,
  LogOut,
  Wallet,
  Wrench,
} from './BrandIcons.tsx'
import {
  type Garage,
  type Kind,
  type Snapshot,
  demoId,
  garageSchema,
  localDate,
  planFor,
  planLimits,
  schedule,
} from '../shared/model.ts'
import { api, Store, pages, type Page, type Popup, useApp } from './context.ts'
import { pagesBuild, mediaRoot, closedBeta } from './runtime.ts'
import { example } from './demo.ts'
import { Intro, firstWatch } from './Intro.tsx'
import { AboutVideo, Welcome, logoPath } from './Welcome.tsx'
import { Overview } from './Overview.tsx'
import { Costs, GaragePage, Journal, Service } from './Pages.tsx'
import { Avatar, Creator, Verified } from './Driver.tsx'
import { Modal } from './Modal.tsx'
import '@fontsource-variable/onest'
import './style.css'
import './plans.css'
import './premium.css'
import { Contacts } from './Support.tsx'
import { NotificationPrompt, SupportAlert, ActivationAlert, NoticeOverlay, useUnread, isChatReply } from './Inbox.tsx'
import { allowed, ping, maintenanceStatus } from './connection.ts'
import { Cookies, SupportPage, setAppearanceTier, MfaPrompt } from './Preferences.tsx'

import './polish.css'
import { BannerProvider, GlobalBanner } from './GlobalBanner.tsx'
import { siteReleases } from './releases.ts'
import { labelPlan, paidTier, TierIcon } from './Tier.tsx'
import { activated,RecoveryLink } from './Account.tsx'

const StaffMenu = lazy(() => import('./StaffMenu.tsx'))
const Places = lazy(() => import('./Places.tsx'))
const Community = lazy(() => import('./Community.tsx').then((m) => ({ default: m.Community })))
const Useful = lazy(() => import('./Useful.tsx').then((m) => ({ default: m.Useful })))
const key = 'autozar1x-guest-v1'
const routes = Object.keys(pages) as Page[]
const hub: Page[] = pagesBuild
  ? ['news', 'searchId', 'feed', 'community', 'messages', 'socialProfile', 'channel', 'updates', 'socialSupport', 'places', 'useful', 'support', 'staff']
  : ['useful', 'support', 'staff']
const socialPages:Page[]=['news','searchId','feed','community','messages','socialProfile','channel','updates','socialSupport']
const icons = {
  searchId: Search,
  channel: Radio,
  updates: History,
  messages: MessageCircle,
  socialProfile: UserRound,
  news: Newspaper,
  feed: PanelsTopLeft,
  community: UsersRound,
  places: MapPinned,
  useful: Compass,
  support: Headphones,
  staff: ShieldAlert,
  socialSupport: Headphones,
  overview: LayoutGrid,
  journal: BookOpen,
  costs: Wallet,
  service: Wrench,
  garage: CarFront,
}
function route() {
  const hash = location.hash.slice(1).split('/')[0] as Page
  return hash==='news'?'channel':routes.includes(hash) ? hash : 'overview'
}
function guest(): Garage {
  const raw = localStorage.getItem(key)
  return raw ? garageSchema.parse(JSON.parse(raw)) : { selected: '', cars: [] }
}

type ChannelState={muted:boolean;latest:number;unread:number}
function useChannelStatus(read=false){
 const {user,toast}=useApp();const [state,setState]=useState<ChannelState>();const last=useRef<number|null>(null)
 useEffect(()=>{if(!user||!pagesBuild){setState(undefined);return}let live=true,busy=false;last.current=null
 const load=async()=>{if(busy||document.hidden)return;busy=true;try{const c=await import('./cloud.ts');const s=await c.experience<ChannelState>(read?'channelRead':'channelStatus');if(!live)return;if(!read&&last.current!==null&&s.latest>last.current&&!s.muted)toast('Новая публикация в официальном канале AutoZar1x');last.current=s.latest;setState(s)}catch{}finally{busy=false}}
 const refresh=()=>void load();refresh();const timer=window.setInterval(refresh,30000);window.addEventListener('az-channel-change',refresh);document.addEventListener('visibilitychange',refresh);return()=>{live=false;clearInterval(timer);window.removeEventListener('az-channel-change',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[user?.id,read]);return state
}
function SocialNav({page}:{page:Page}){const {go}=useApp();const items:Page[]=['searchId','feed','messages','channel','updates','socialProfile','socialSupport'];return <nav className="az-social-bottom" aria-label="Навигация сообщества">{items.map(p=>{const Icon=icons[p];return <button key={p} aria-current={page===p||p==='feed'&&page==='community'?'page':undefined} onClick={()=>go(p)}><Icon size={22}/><span>{p==='searchId'?'Поиск ID':p==='channel'?'Канал':p==='updates'?'Обновления':p==='socialProfile'?'Профиль':pages[p]}</span></button>})}</nav>}
function ChannelHead() {
  const {user,run,toast,busy}=useApp()
  const state=useChannelStatus(true)
  const [muted,setMuted]=useState(false)
  useEffect(()=>{if(state)setMuted(state.muted)},[state])
  return <section className="az-channel-head az-official-channel-head">
    <div className="az-channel-cover"><div className="az-channel-cover-line"/><div className="az-channel-logo"><img src={mediaRoot+'icon.svg'} alt="AutoZar1x"/></div><span className="az-channel-official"><Verified size={15}/> Официальный канал</span></div>
    <div className="az-channel-info">
      <div className="az-channel-identity"><div><h2>AutoZar1x <Verified size={21}/></h2><p>Новости проекта, релизы и объявления.</p></div></div>
      <div className="az-channel-membership"><Radio size={18}/><div><strong>{user?'Вы подписаны':'Канал AutoZar1x'}</strong><small>{user?'Подписка включена для всех участников':'Официальные публикации'}</small></div></div>
      {user&&<button className="btn secondary full az-channel-mute" aria-pressed={muted} disabled={busy||!state} onClick={()=>void run(async()=>{const s=await (await import('./cloud.ts')).experience<ChannelState>('channelMute',{muted:!muted});setMuted(s.muted);window.dispatchEvent(new Event('az-channel-change'));toast(s.muted?'Уведомления канала выключены':'Уведомления канала включены')})}>{muted?<BellOff size={18}/>:<Bell size={18}/>} {muted?'Включить уведомления':'Выключить уведомления'}</button>}
    </div>
  </section>
}
function UpdateCenter(){return <section className="az-release stack"><div className="az-channel-head"><History size={30}/><h2>История обновлений AutoZar1x</h2><p>Все заметные изменения сайта, новые возможности и исправления.</p></div>{siteReleases.map(release=><article className="story az-release-entry" key={release.id}><small>{release.date} · {release.category}</small><h3>{release.title}</h3><ul>{release.changes.map(change=><li key={change}>{change}</li>)}</ul></article>)}</section>}

const desktopColors: Partial<Record<Page, string>> = {
  overview: '#a3e76f', journal: '#78bfff', costs: '#b99cff', service: '#ffbf70', garage: '#57d5d1',
  places: '#78bfff', useful: '#f2cf74', support: '#ff9298',
  searchId: '#78bfff', feed: '#b99cff', messages: '#a3e76f', channel: '#57d5d1', updates: '#ffbf70', socialProfile: '#ff9298', socialSupport: '#ffbf94',
}
function DesktopNav({ page, social }: { page: Page; social: boolean }) {
  const { car, go } = useApp()
  const primary: Page[] = social
    ? ['searchId', 'feed', 'messages', 'channel', 'updates', 'socialProfile', 'socialSupport']
    : car ? routes.filter(id => !hub.includes(id)) : ['overview']
  const secondary = social ? [] : hub.filter(id => id!=='staff'&&!socialPages.includes(id))
  const row = (id: Page) => {
    const Icon = icons[id]
    const active = page === id || (id === 'feed' && page === 'community')
    return (
      <a key={id} href={'#' + id} aria-current={active ? 'page' : undefined}
        onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(id) }}>
        <span className="az-nav-icon" style={{ color: desktopColors[id] || 'var(--lime)' }}><Icon size={19} /></span>
        <span>{id === 'updates' ? 'Обновления' : pages[id]}</span>
        <ChevronRight className="az-nav-chevron" size={15} aria-hidden="true" />
      </a>
    )
  }
  return <aside className="az-desktop-sidebar">
    <nav aria-label={social ? 'Разделы сообщества' : 'Разделы автомобиля'}>
      <div className="az-desktop-nav-group">{primary.map(row)}</div>
      {!!secondary.length && <div className="az-desktop-nav-group">{secondary.map(row)}</div>}
    </nav>
  </aside>
}
function Header({ page, exitDemo, overlay, transient, dismissTransient }: { page: Page | 'welcome'; exitDemo: () => void; overlay?:string;transient:string;dismissTransient:()=>void }) {
  const {
    open,
    go,
    car,
    user,
    plan,
    day,
    garage: { profile },
  } = useApp()
  const taps=useRef({count:0,time:0})
  function logoClick(){const now=Date.now();taps.current={count:now-taps.current.time<1800?taps.current.count+1:1,time:now};if(taps.current.count>=5){taps.current.count=0;go('staff')}else if(page!=='staff')go(social?'channel':'overview')}
  const name = profile?.name ?? user?.name
  const social=socialPages.includes(page as Page)
  useChannelStatus(page==='channel')
  const { unread, supportUnread, notices, isActivation, dismissSupport } = useUnread(page==='support'||page==='socialSupport'||overlay==='support'||overlay==='supportReset')
  const alert = car && (schedule(car, day).some((s) => s.soon) || car.condition !== 'ok')
  return (
    <header className={(social?'az-social-header':'az-auto-header')+(page!=='welcome'?' az-desktop-chrome':'')}>
      <div className="frame top">
        <button className="wordmark" aria-label="AutoZar1x" onClick={logoClick}>
          <svg viewBox="0 0 47 34" aria-hidden="true">
            <path fill="currentColor" d={logoPath} />
          </svg>
          <span>AutoZar1x<small className="az-section-caption">{social?'Сообщество':'Авто'}</small></span>
        </button>
        {car && !social && (
          <nav aria-label="Основная навигация">
            {routes
              .filter((id) => !hub.includes(id))
              .map((id) => {
                const Icon = icons[id]
                return (
                  <a
                    href={'#' + id}
                    key={id}
                    aria-current={page === id ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault()
                      go(id)
                    }}
                  >
                    <Icon size={21} />
                    {pages[id]}
                  </a>
                )
              })}
          </nav>
        )}
        <div className="utilities">
          {user&&!(!social&&car?.id===demoId)&&<button className="pro az-subscription-trigger" onClick={()=>open({type:'pro'})}><Wallet size={16}/> <span>Подписка</span></button>}
          {(car || user) && (
            <button className="bell" aria-label="Уведомления" onClick={() => open({ type: 'bell' })}>
              <Bell size={22} />
              {(alert || unread) && <i className={supportUnread ? 'support-dot' : undefined} />}
            </button>
          )}
          {!social && car?.id === demoId ? (
            <button className="exit-demo" onClick={exitDemo}>
              <LogOut size={16} />
              Выйти из демо
            </button>
          ) : !social && !user ? (
            <button className="pro" onClick={() => open({ type: 'pro' })}>
              Тарифы
            </button>
          ) : null}
          <div className="account-wrap">
            <button className="account" aria-label="Профиль" onClick={() => open({ type: 'profile' })}>
              <Avatar name={name} photo={profile?.avatar} />
              <b>{name?.split(' ')[0] || 'Профиль'}</b>
              <ChevronDown size={16} />
            </button>
            {user && (user.owner || plan !== 'Free') && (
              <span
                className={'rank-pin rank-' + (user.owner ? 'owner' : plan)}
                title={user.owner ? 'Официальный аккаунт' : labelPlan(plan)}
                aria-label={user.owner ? 'Официальный аккаунт' : labelPlan(plan)}
                style={{ pointerEvents: user.owner?'auto':'none' }}
              >
                {user.owner?<Verified size={14}/>:<TierIcon level={plan} size={14}/>}
              </span>
            )}
          </div>
          {pagesBuild&&user&&<button className="az-space-toggle" aria-label={social?'Перейти в Авто':'Перейти в Сообщество'} title={social?'Перейти в Авто':'Перейти в Сообщество'} onClick={()=>go(social?'overview':'channel')}><span>{social?<CarFront size={21}/>:<UsersRound size={21}/>}<ArrowLeftRight size={12}/></span><small>{social?'Авто':'Сообщество'}</small></button>}
        </div>
      </div>
      {!social&&<div className="hub-wrap">
        <div className="frame hub" role="navigation" aria-label="Разделы сайта">
          {hub.filter(id=>id!=='staff'&&!socialPages.includes(id)).map((id) => {
            const Icon = icons[id]
            return (
              <a
                key={id}
                href={'#' + id}
                aria-current={page === id ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault()
                  go(id)
                }}
              >
                <Icon size={16} />
                {pages[id]}
              </a>
            )
          })}
        </div>
      </div>}
      {(!!notices.length||!!transient)&&<NoticeOverlay layer={overlay}>{notices.map(notice=>isActivation(notice)?<ActivationAlert key={notice.id} notice={notice} close={()=>dismissSupport(notice.id)}/>:<SupportAlert key={notice.id} notice={notice} close={()=>dismissSupport(notice.id)} view={()=>{dismissSupport(notice.id);if(isChatReply(notice))go(social?'socialSupport':'support');else if(/^Новое сообщение от @/i.test(notice.message))go('messages');else open({type:'bell'})}}/>)}{transient&&<article className="az-notice-card local" role="status"><span className="az-notice-icon"><Bell size={22}/></span><div className="az-notice-text"><strong>{transient}</strong></div><button className="az-notice-close" aria-label="Закрыть" onClick={dismissTransient}><X size={18}/></button></article>}</NoticeOverlay>}
    </header>
  )
}

function BlockedScreen({until,reason}:{until:string;reason:string}) {
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer)},[])
  const [activeUntil,setActiveUntil]=useState(until)
  const [activeReason,setActiveReason]=useState(reason)
  const seconds=Math.max(0,Math.ceil((Date.parse(activeUntil)-now)/1000))
  const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600),minutes=Math.floor(seconds%3600/60)
  const clock=[hours,minutes,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
  const checking=useRef(false)
  const [status,setStatus]=useState('Автоматическая проверка доступа включена')
  const check=async()=>{
    if(checking.current)return
    checking.current=true
    try{
      const restored=await (await import('./cloud.ts')).resume()
      if(restored || restored===null) location.reload()
    }catch(error){
      if(error instanceof Error && error.message.startsWith('AZ_BLOCKED:')){
        try{const b=JSON.parse(error.message.slice('AZ_BLOCKED:'.length));setActiveUntil(b.until);setActiveReason(b.reason)}catch{}
        setStatus('Статус проверен · доступ ограничен')
      }else setStatus('Не удалось проверить статус · повторим автоматически')
    }finally{checking.current=false}
  }
  useEffect(()=>{
    const run=()=>{if(!document.hidden)void check()}
    const t=window.setInterval(run,15000)
    document.addEventListener('visibilitychange',run);window.addEventListener('online',run)
    run()
    return()=>{clearInterval(t);document.removeEventListener('visibilitychange',run);window.removeEventListener('online',run)}
  },[])
  useEffect(()=>{if(seconds===0)void check()},[seconds===0])
  return <div className="splash az-blocked"><div className="az-block-brand"><img alt="AutoZar1x" src={mediaRoot+'icon.svg'} width="44"/><span>AutoZar1x<small>Безопасность аккаунта</small></span></div><section className="az-blocked-panel"><div className="az-blocked-icon"><ShieldAlert size={34} strokeWidth={1.5}/></div>
    <h1>{seconds?'Доступ временно ограничен администрацией проекта':'Срок блокировки истёк'}</h1>
    <div className="az-blocked-reason"><small>Причина:</small><p>{activeReason}</p></div>
    <div className="az-blocked-timer"><small>{seconds?'До окончания блокировки':'Блокировка завершена'}</small>{days>0&&<small>{days} д.</small>}<div className="az-clock">{clock.split(":").map((v,i)=><div key={i}><strong>{v}</strong><small>{["ЧАС","МИН","СЕК"][i]}</small></div>)}</div><small>До {new Date(activeUntil).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</small></div>
    <p>{seconds?'Если считаете ограничение ошибочным, обратитесь в поддержку.':'Проверяем доступ на сервере. Сайт откроется автоматически после подтверждения.'}</p>
    <div className="az-check-status" role="status"><i/>{status}</div><button className="btn primary full" onClick={()=>void check()}>Проверить статус сейчас</button><Contacts/></section>
    <button className="text-button" onClick={()=>{localStorage.removeItem('az1-auth-v1');sessionStorage.removeItem('az1-auth-v1');location.reload()}}>Выйти из аккаунта</button>
  </div>
}
function App() {
  const [incoming,setIncoming]=useState<{uid:string;ticket:string}|null>(null)
  const [intro, setIntro] = useState<'first' | 'replay' | null>(() => (firstWatch() ? 'first' : null))
  const [day, setDay] = useState(localDate)
  const [session, setSession] = useState<Snapshot | null>(null)
  const [garage, setGarage] = useState<Garage>({ selected: '', cars: [] })
  const [demoOpen, setDemoOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [failure, setFailure] = useState('')
  const [page, setPage] = useState<Page>(route)
  const [filter, setFilter] = useState<Kind | 'important'>()
  const [stack, setStack] = useState<Popup[]>([])
  const popup = stack.at(-1)
  const setPopup = (p: Popup | null) => setStack(p ? [p] : [])
  const [denied, deny] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMessage] = useState('')
  const timeout = useRef<number>(0)
  const lock = useRef(false)
  const user = session?.user ?? null
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.data === 'az-open-inbox' && user && !lock.current) {
        setIntro(null)
        setPopup({ type: 'bell' })
      }
    }
    navigator.serviceWorker?.addEventListener('message', receive)
    return () => navigator.serviceWorker?.removeEventListener('message', receive)
  }, [user])
  const [revision, refreshPlan] = useState(0)
  const plan = planFor(user)
  const pro = plan === 'Pro'
  useEffect(()=>{setAppearanceTier(plan,!!user?.owner)},[plan,user?.owner])
  useEffect(() => {
    if (!user || plan === 'Free') return
    const expires = plan === 'Pro' ? user.proUntil : plan === 'Lite' ? user.liteUntil || 0 : user.goUntil
    const update = () => refreshPlan((v) => v + 1)
    const timer = window.setTimeout(
      update,
      Math.max(0, Math.min(2147483647, expires - Date.now() - (user.skew || 0) + 50)),
    )
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [plan, user, revision])
  // Older versions saved a sample on first load. Its presence is not consent to open it.
  const visible = garage.cars.filter((c) => c.id !== demoId || demoOpen)
  const car = visible.find((c) => c.id === garage.selected) ?? visible[0]
  function toast(s: string) {
    clearTimeout(timeout.current)
    setMessage(s)
    timeout.current = window.setTimeout(() => setMessage(''), 5000)
  }
  function open(m: Popup | null) {
    if (lock.current && m == null) return
    setMessage('')
    if (m?.type === 'community') {
      go('community')
      return
    }
    if (!m) {
      setPopup(null)
      return
    }
    setStack((old) => {
      const prior = old.at(-1)
      if (!prior) return [m]
      if (prior.type === 'auth' || prior.type === 'recovery' || prior.type === m.type)
        return [...old.slice(0, -1), m]
      const index = old.findIndex((x) => x.type === m.type)
      return index >= 0 ? old.slice(0, index + 1) : [...old, m]
    })
  }
  function back() {
    if (lock.current) return
    setMessage('')
    setStack((old) => old.slice(0, -1))
  }
  function account(data: Snapshot | null, entering = false) {
    if (entering) {
      history.replaceState(null, '', location.pathname + '#overview')
      setPage('overview')
      setFilter(undefined)
      window.scrollTo(0, 0)
    }
    if ((data?.user.id ?? data?.user.email) !== (user?.id ?? user?.email)) setDemoOpen(false)
    setSession(data)
    setGarage(data ? data.garage : guest())
    setPopup(null)
  }
  useEffect(() => {
    async function load() {
      try {
        await allowed()
        const paying = new URLSearchParams(location.search).has('payment')
        const data = pagesBuild
          ? localStorage.getItem('az1-auth-v1') || sessionStorage.getItem('az1-auth-v1')
            ? await (await import('./cloud.ts')).resume()
            : null
          : await api<Snapshot | null>('session')
        if (data && location.hash !== '#intro') setIntro(null)
        account(data)
        if(!data && socialPages.includes(route())) {history.replaceState(null,'',location.pathname+location.search+'#overview');setPage('overview')}
        if (new URLSearchParams(location.search).has('recover')) {
          history.replaceState(null, '', location.pathname + location.hash)
          setIntro(null)
          setPopup({type:'support',category:'reset'})
        }
        if (new URLSearchParams(location.search).has('inbox') && data) {
          history.replaceState(null, '', location.pathname + location.hash)
          setPopup({ type: 'bell' })
        }
        if (pagesBuild && data && paying) {
          const id = new URLSearchParams(location.search).get('payment')!
          const key = 'az-order-' + data.user.id
          history.replaceState(null, '', location.pathname + location.hash)
          setPopup({ type: 'pro' })
          try {
            const cloud = await import('./cloud.ts')
            const payment = await cloud.sbp('check', undefined, id)
            if (payment.paid && payment.untilMs) {
              account(await cloud.activate('status'))
              setPopup({ type: 'pro', tier: paidTier(payment.tier) })
              toast(payment.test ? 'Тестовый платёж подтверждён. Реальная подписка не начислена.' : activated(labelPlan(paidTier(payment.tier)), payment.untilMs))
            } else
              toast(
                payment.canceled
                  ? 'Оплата отменена.'
                  : 'Ждём подтверждения банка. Обновите статус через минуту.',
              )
            if (payment.paid || payment.canceled) localStorage.removeItem(key)
          } catch {
            toast('Проверьте статус оплаты в разделе подписки.')
          }
        }
        if (!pagesBuild && data && paying) {
          history.replaceState(null, '', location.pathname + location.hash)
          setPopup({ type: 'pro' })
          try {
            const paid = await api<Snapshot>('billing/check', {})
            account(paid)
            if (paid.user.proUntil > data.user.proUntil) toast(activated('Pro', paid.user.proUntil))
            setPopup({ type: 'pro' })
          } catch {
            toast('Проверьте статус платежа в разделе «Тарифы и промокоды».')
          }
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'Отключите VPN') {
          deny(true)
          return
        }
        setFailure(
          pagesBuild &&
            err instanceof Error &&
            !(err instanceof TypeError || err instanceof DOMException || err.name === 'ZodError')
            ? err.message
            : 'Не удалось загрузить гараж. Проверьте подключение к серверу и доступ к хранилищу браузера.',
        )
      } finally {
        if ((window as Window & { azBoot?: () => boolean }).azBoot?.() !== false) setLoading(false)
      }
    }
    void load()
    const refresh = () => {
      if (location.hash === '#intro') setIntro('first')
      setPage(route())
      setFilter(undefined)
      setPopup(null)
      window.scrollTo(0, 0)
    }
    const storage = (event: StorageEvent) => {
      if (event.key === 'az1-auth-v1') {
        try {
          if (
            JSON.parse(event.oldValue || 'null')?.user?.id !==
            JSON.parse(event.newValue || 'null')?.user?.id
          )
            window.location.reload()
        } catch {
          window.location.reload()
        }
      }
      if (event.key === key && !lock.current) window.location.reload()
    }
    const timer = setInterval(() => setDay(localDate()), 60000)
    window.addEventListener('popstate', refresh)
    window.addEventListener('storage', storage)
    return () => {
      window.removeEventListener('popstate', refresh)
      window.removeEventListener('storage', storage)
      clearInterval(timer)
    }
  }, [])
  const latest = useRef({ session, popup })
  latest.current = { session, popup }
  useEffect(() => {
    if (!pagesBuild || !user?.id || denied) return
    const id = user.id
    let cancelled = false,
      off: (() => void) | undefined
    const pending = new Set<string>()
    let timer: number
    async function flush() {
      if (cancelled || document.hidden) return
      if (lock.current) {
        timer = window.setTimeout(flush, 450)
        return
      }
      const signals = new Set(pending)
      pending.clear()
      const cloud = await import('./cloud.ts')
      if (cancelled) return
      if (signals.has('plan') || signals.has('sync')) {
        try {
          if (signals.has('sync') && (await cloud.restricted()) && !cancelled) return location.reload()
          const next = await cloud.syncAccess()
          if (!cancelled && !lock.current)
            setSession((s) => (s && s.user.id === id ? { ...s, user: { ...s.user, ...next } } : s))
        } catch {}
      }
      if (signals.has('garage') || signals.has('sync')) {
        try {
          const prev = latest.current.session
          if (!prev || prev.user.id !== id) return
          const version = await cloud.garageVersion(id)
          if (cancelled || version <= prev.version) return
          if (latest.current.popup || lock.current) {
            pending.add('garage')
            timer = window.setTimeout(flush, 2500)
            return
          }
          const next = await cloud.syncGarage(id)
          if (
            !cancelled &&
            !lock.current &&
            !latest.current.popup &&
            next.version > (latest.current.session?.version || 0)
          ) {
            setSession(next)
            setGarage(next.garage)
            toast('Гараж обновлён')
          }
        } catch {}
      }
    }
    function signal(name: string) {
      if (cancelled) return
      if (name === 'access') return location.reload()
      if (name === 'sync' || name === 'inbox') ping('inbox')
      if (['sync', 'feed', 'inbox'].includes(name)) ping('feed')
      if (['sync', 'mail'].includes(name)) ping('mail')
      if (['garage', 'sync', 'plan'].includes(name)) {
        pending.add(name)
        clearTimeout(timer)
        timer = window.setTimeout(flush, 250)
      }
    }
    void import('./cloud.ts').then((c) => {
      if (!cancelled) off = c.subscribe(id, signal)
    })
    function check() {
      if (!document.hidden) signal('sync')
    }
    const fallback = setInterval(check, 120000)
    document.addEventListener('visibilitychange', check)
    return () => {
      cancelled = true
      clearTimeout(timer)
      clearInterval(fallback)
      off?.()
      document.removeEventListener('visibilitychange', check)
    }
  }, [user?.id, denied])
  useEffect(() => {
    if (!pagesBuild || denied) return
    const check = () => {
      if (!document.hidden)
        void allowed().catch((e) => {
          if (e.message === 'Отключите VPN') deny(true)
        })
    }
    window.addEventListener('online', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.removeEventListener('online', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [denied])
  function go(p: Page, f?: Kind | 'important') {
    if (lock.current) return
    if (!user && (socialPages.includes(p)||p==='staff')) { open({type:'auth'}); return }
    setFilter(f)
    setPopup(null)
    setPage(p)
    if (route() !== p) history.pushState(null, '', '#' + p)
    window.scrollTo(0, 0)
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      await fn()
    } catch (error) {
      if(error instanceof Error && error.message.startsWith('AZ_BLOCKED:')){
        setPopup(null)
        setFailure(error.message)
        return
      }
      toast(
        error instanceof Error && !(error instanceof TypeError || error instanceof DOMException)
          ? error.message
          : 'Не удалось сохранить. Проверьте сеть и свободное место.',
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  async function save(next: Garage, msg = 'Изменения сохранены') {
    let success = false
    await run(async () => {
      const parsed = garageSchema.safeParse(next)
      if (!parsed.success)
        throw Error('Проверьте поля и допустимые значения. В гараже может быть до 15 автомобилей.')
      if (session) {
        const count = (g: Garage) => g.cars.filter((c) => c.id !== demoId).length
        if (count(parsed.data) > Math.max(count(garage), planLimits[planFor(user)]))
          throw Error('Для добавления автомобиля откройте «Тарифы».')
        account(
          pagesBuild
            ? await (
                await import('./cloud.ts')
              ).storeGarage(
                parsed.data,
                session.version,
                parsed.data.profile?.name !== garage.profile?.name,
              )
            : await api<Snapshot>('garage', { garage: parsed.data, version: session.version }, 'PUT'),
        )
      } else {
        localStorage.setItem(key, JSON.stringify(parsed.data))
        setGarage(parsed.data)
        setPopup(null)
      }
      if (parsed.data.selected !== demoId) setDemoOpen(false)
      if (msg) toast(msg)
      success = true
    })
    return success
  }
  async function startDemo() {
    if (car || lock.current) return
    if (!garage.cars.length && !(await save({ ...garage, ...example(day) }, ''))) return
    setDemoOpen(true)
    go('overview')
  }
  function exitDemo() {
    setDemoOpen(false)
    go('overview')
  }
  function newCar() {
    if (!user) return open({ type: 'auth', register: true, thenCar: true })
    const count = garage.cars.filter((c) => c.id !== demoId).length
    if (count >= 15) return toast('В гараже уже 15 автомобилей.')
    if (count >= planLimits[plan]) return open({ type: 'pro', tier: count === 1 ? 'Go' : 'Pro' })
    open({ type: 'car' })
  }
  async function select(id: string) {
    if (id === garage.selected || (await save({ ...garage, selected: id }, 'Автомобиль выбран')))
      go('overview')
  }
  const current = !user && (socialPages.includes(page)||page==='staff') ? 'welcome' : car || hub.includes(page) ? page : 'welcome'
  const social=socialPages.includes(current as Page)
  if (denied)
    return (
      <div className="splash denied">
        <ShieldAlert size={49} />
        <h1>Вход через VPN</h1>
        <p>AutoZar1x работает для водителей в России и Беларуси. Отключите VPN и повторите проверку.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          Проверить ещё раз
        </button>
        <Contacts />
      </div>
    )
  if(failure.startsWith('AZ_BLOCKED:')){
    try{const block=JSON.parse(failure.slice('AZ_BLOCKED:'.length)) as {until:string;reason:string};return <BlockedScreen {...block}/> }catch{}
  }
  if (loading || failure)
    return (
      <div className="splash">
        <div className="az-loader-logo"><img alt="AutoZar1x" src={mediaRoot + 'icon.svg'} width="68" /></div>
        {!failure&&<div className="az-loader-line"><i/></div>}
        {failure || 'Осталось совсем чуть-чуть…'}
        {failure && <Contacts />}
        {failure && pagesBuild && (
          <button
            className="text-button"
            onClick={() => {
              localStorage.removeItem('az1-auth-v1')
              sessionStorage.removeItem('az1-auth-v1')
              location.reload()
            }}
          >
            Войти заново
          </button>
        )}
        {failure && (
          <button className="btn primary" onClick={() => location.reload()}>
            Повторить
          </button>
        )}
      </div>
    )
  if (intro === 'first' && (!closedBeta || !pagesBuild || !!user) && (!user || location.hash === '#intro')) {
    return (
      <Intro
        replay={false}
        finish={() => {
          if (location.hash === '#intro')
            history.replaceState(null, '', location.pathname + location.search)
          setIntro(null)
        }}
      />
    )
  }
  return (
    <Store.Provider
      value={{
        garage,
        car,
        user,
        pro,
        plan,
        day,
        go,
        toast,
        busy,
        run,
        account,
        save,
        select,
        newCar,
        watchIntro: () => {
          if (lock.current) return
          setIntro('replay')
        },
        open,
        back,
        change: (c, m) => save({ ...garage, cars: garage.cars.map((i) => (i.id === c.id ? c : i)) }, m),
      }}
    >
      <GlobalBanner />
      {pagesBuild&&!popup&&!intro&&!user&&page!=='support'&&<RecoveryLink resume={()=>open({type:'support',category:'reset'})}/>} 
      {pagesBuild&&user?.id&&<StaffAlerts key={user.id} uid={user.id} open={ticket=>{if(user.id&&!lock.current){setIncoming({uid:user.id,ticket});go('staff')}}}/>} 
      <svg width="0" height="0" className="photo-defs" aria-hidden="true">
        <defs>
          <filter
            id="studio-cutout"
            colorInterpolationFilters="sRGB"
            x="0%"
            y="0%"
            width="100%"
            height="100%"
          >
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -2 -2 -2 0 5.76"
              result="mask"
            />
            <feMorphology in="mask" operator="erode" radius="1" result="inside" />
            <feGaussianBlur in="inside" stdDeviation="0.48" result="soft" />
            <feComposite in="SourceGraphic" in2="soft" operator="in" />
          </filter>
        </defs>
      </svg>
      {closedBeta && pagesBuild && !user ? (
        <main className="splash">
          <img alt="AutoZar1x" src={mediaRoot + 'icon.svg'} width="64" />
          <h1>AutoZar1x в разработке</h1>
          <p>Проводим закрытое тестирование. Доступ пока только по приглашению.</p>
          <button className="btn primary" onClick={() => open({ type: 'auth' })}>Войти</button>
          <button className="btn secondary" onClick={() => open({ type: 'auth', register: true })}>Есть код приглашения</button>
          <Contacts />
        </main>
      ) : <>
      <Header page={current} exitDemo={exitDemo} overlay={popup?.type} transient={msg} dismissTransient={()=>setMessage('')}/>
      <div data-view={current} className={'az-app-layout'+(current==='staff'?' az-staff-layout':current!=='welcome'?' az-desktop-layout':'')}>
      {current!=='welcome'&&current!=='staff'&&<DesktopNav page={current} social={social}/>}
      <main
        className={social?'frame hub-page az-social-space'+(page==='channel'?' az-channel-page':''):hub.includes(current as Page) ? 'frame hub-page' : car ? 'frame' : 'frame start-page'}
        key={current + car?.id + filter}
      >
        {!social&&user&&current!=='staff'&&<MfaPrompt/>}
        {hub.includes(current as Page) ? (
          <>
            <div className="hub-heading">
              <h1>{page === 'feed' ? 'Лента публикаций' : pages[page]}</h1>
            </div>
            <Suspense fallback={<p role="status">Открываем раздел…</p>}>
              {page==='staff'?<StaffMenu incoming={incoming?.uid===user?.id?incoming?.ticket:undefined} consumed={()=>setIncoming(null)}/>:page === 'places' ? (
                <Places />
              ) : page === 'useful' ? (
                <Useful />
              ) : (page === 'support' || page === 'socialSupport') ? (
                <SupportPage full />
              ) : (
                page==='updates'?<UpdateCenter/>:<>{page==='channel'&&<ChannelHead/>}<Community key={page} feedOnly={page === 'feed'} newsOnly={page === 'news'||page==='channel'} channelOnly={page==='channel'} startMode={page==='searchId'?'search':page==='messages'?'chat':page==='socialProfile'?'profile':undefined}/></>
              )}
            </Suspense>
          </>
        ) : current === 'welcome' ? (
          <Welcome startDemo={startDemo} cookie={null} />
        ) : current === 'overview' ? (
          <Overview />
        ) : current === 'journal' ? (
          <Journal filter={filter} />
        ) : current === 'costs' ? (
          <Costs />
        ) : current === 'service' ? (
          <Service />
        ) : (
          <GaragePage />
        )}
        {!social&&current!=='staff'&&<footer>
          <Creator />
          <button className="docs-link" onClick={() => open({ type: 'legal' })}>
            Документы и cookie
          </button>
          <button className="docs-link" onClick={()=>open({type:'organization'})}>Об организации</button>
          <Contacts />
          {car && <AboutVideo />}
          {car && (
            <div className="storage">
              {!user && <span>Данные хранятся в этом браузере</span>}
              {car?.id === demoId ? (
                <button onClick={newCar}>Добавить свой автомобиль</button>
              ) : user ? (
                <button onClick={() => open({ type: 'backup' })}>Резервные копии</button>
              ) : (
                <button onClick={() => open({ type: 'auth', register: true })}>Создать аккаунт</button>
              )}
            </div>
          )}
        </footer>}
      </main>
      {current!=='staff'&&!['community','socialProfile','feed','channel','news','updates'].includes(current)&&<DesktopBar key={'bar-'+current+car?.id+filter} page={current} social={!!social}/>}
      </div>
      {social&&<SocialNav page={page}/>}

      </>}
      {!popup && !intro && <Cookies />}
      {!popup && !intro && <NotificationPrompt />}
      {popup&&<Modal key={popup.type+(popup.type==='support'?':'+(popup.category||''):'')} popup={popup} message="" />}
      {closedBeta&&pagesBuild&&!user&&msg&&<NoticeOverlay layer={popup?.type}><article className="az-notice-card local" role="status"><span className="az-notice-icon"><Bell size={22}/></span><div className="az-notice-text"><strong>{msg}</strong></div><button className="az-notice-close" aria-label="Закрыть" onClick={()=>setMessage('')}><X size={18}/></button></article></NoticeOverlay>}
      {intro === 'replay' && <Intro replay finish={() => setIntro(null)} />}
    </Store.Provider>
  )
}

// A tab can outlive a deployment and need a new copy of a lazy-loaded page.
class SiteGuard extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    ;(window as Window & { azBoot?: () => boolean }).azBoot?.()
  }
  render() {
    return this.state.failed ? (
      <div className="splash denied">
        <ShieldAlert size={44} />
        <h1>Не удалось открыть раздел</h1>
        <p>Обновите страницу. При повторной ошибке обратитесь в поддержку.</p>
        <button className="btn primary" onClick={() => location.reload()}>
          Перезагрузить сайт
        </button>
        <Contacts />
      </div>
    ) : (
      this.props.children
    )
  }
}
// The gate checks independently of login; a return notice is shown once per waiting tab.
function MaintenanceGate() {
  const [mode, setMode] = useState<'checking' | 'open' | 'closed' | 'unavailable' | 'vpn'>(pagesBuild ? 'checking' : 'open')
  const [restored, setRestored] = useState(false)
  const [checking, setChecking] = useState(false)
  const [lastChecked, setLastChecked] = useState('')
  const [remaining,setRemaining]=useState(5)
 const [staffControl,setStaffControl]=useState(false),[staffOpen,setStaffOpen]=useState(location.hash==='#staff')
 const staffClicks=useRef({count:0,time:0})
 function staffLogo(){const now=Date.now();staffClicks.current={count:now-staffClicks.current.time<1800?staffClicks.current.count+1:1,time:now};if(staffClicks.current.count>=5){staffClicks.current.count=0;setStaffOpen(true)}}
  const nextAt=useRef(Date.now()+5000)
  const waiting = useRef(false)
  const refresh = useRef<() => void>(() => {})
  useEffect(() => {
    if (!pagesBuild) return
    try { waiting.current = sessionStorage.getItem('az-maintenance-waiting') === '1' } catch {}
    let disposed = false, busy = false
    let controller: AbortController | undefined
    const check = async () => {
      if (disposed || busy) return
      busy = true
      setChecking(true)
      nextAt.current=Date.now()+5000;setRemaining(5)
      controller = new AbortController()
      const timer = window.setTimeout(() => controller?.abort(), 12000)
      try {
        const health = await maintenanceStatus(controller.signal)
        if (disposed) return
        setLastChecked(new Date().toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit', second:'2-digit'}))
        if (health.active && health.result!=='vpn' && await (await import('./cloud.ts')).maintenanceOwner()) {
          if(disposed)return;waiting.current=false;try{sessionStorage.removeItem('az-maintenance-waiting')}catch{};setRestored(false);setMode('open')
        } else if (health.active) {
          const control=health.result!=='vpn'&&await (await import('./cloud.ts')).maintenanceStaffControl();if(disposed)return;setStaffControl(control);if(location.hash==='#staff')setStaffOpen(true)
          waiting.current = true
          try { sessionStorage.setItem('az-maintenance-waiting','1') } catch {}
          setRestored(false)
          setMode('closed')
        } else if (health.result === 'vpn') {
          setRestored(false)
          setMode('vpn')
        } else if (health.result === 'retry') {
          setMode(prev=>prev==='vpn'?'vpn':'open')
        } else {
          if (waiting.current) {
            waiting.current = false
            try { sessionStorage.removeItem('az-maintenance-waiting') } catch {}
            setRestored(true)
          }
          setMode('open')
        }
      } catch {
        if (!disposed) setMode(prev => prev === 'closed' || prev === 'open' || prev === 'vpn' ? prev : 'unavailable')
      } finally {
        clearTimeout(timer)
        busy = false
        if (!disposed) setChecking(false)
      }
    }
    const resume = () => { if (!document.hidden) void check() }
    refresh.current = () => void check()
    void check()
    const poll = window.setInterval(resume, 5000)
    const countdown=window.setInterval(()=>setRemaining(Math.max(0,Math.ceil((nextAt.current-Date.now())/1000))),200)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    window.addEventListener('online', resume)
    return () => {
      disposed = true
      controller?.abort()
      clearInterval(poll)
      clearInterval(countdown)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('online', resume)
    }
  }, [])
  useEffect(() => {
    if (mode === 'closed' || mode === 'unavailable' || mode === 'vpn') {
      ;(window as Window & { azBoot?: () => boolean }).azBoot?.()
    }
  }, [mode])
  // A recovery notice is transient and must not survive indefinitely in a background tab.
  useEffect(() => {
    if (!restored) return
    const until = Date.now() + 5000
    const dismiss = () => setRestored(false)
    const resume = () => { if (Date.now() >= until) dismiss() }
    const timer = window.setTimeout(dismiss, 5000)
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', resume)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', resume)
    }
  }, [restored])
  if (mode === 'open') return <>
    <BannerProvider><SiteGuard><App /></SiteGuard></BannerProvider>
    {restored && <aside className="az-restored-notice" role="status">
      <span className="az-restored-icon" aria-hidden="true"><Check size={22}/></span>
      <div><strong>AutoZar1x снова работает!</strong><p>Технические работы завершены. Доступ восстановлен.</p></div>
      <button type="button" onClick={() => setRestored(false)} aria-label="Закрыть уведомление"><X size={18}/></button>
    </aside>}
  </>
  if (mode === 'checking') return <div className="splash" role="status">Проверяем доступность AutoZar1x…</div>
  if(mode==='closed'&&staffControl&&staffOpen)return <main className="frame az-staff-maintenance"><Suspense fallback={<p>Открываем STAFF…</p>}><StaffMenu restricted onExit={()=>{history.replaceState(null,'','#overview');setStaffOpen(false)}}/></Suspense></main>
  const closed = mode === 'closed'
  const vpn = mode === 'vpn'
  return <main className="az-maintenance-screen" aria-live="polite">
    <div className="az-maintenance-wrap">
      <div className="az-maintenance-brand" onClick={staffLogo}><img src={mediaRoot + 'icon-192.png?v=4'} width="42" height="42" alt="" /><span>AutoZar1x<small>Ваш автомобиль. В одном месте.</small></span></div>
      <section className="az-maintenance-card">
        <div className="az-maintenance-status"><i />{closed ? 'ВРЕМЕННО НЕДОСТУПЕН' : vpn?'ВХОД ЧЕРЕЗ VPN':'ПРОВЕРКА СОЕДИНЕНИЯ'}</div>
        <div className="az-maintenance-visual" aria-hidden="true"><div className="az-maintenance-orbit"/><div className="az-maintenance-symbol">{vpn?<ShieldAlert size={48}/>:<Wrench size={48}/>}</div><span className="az-maintenance-spark">+</span></div>
        <h1>{closed ? 'Становимся лучше' : vpn?'Вход через VPN':'Проверяем соединение'}</h1>
        <p>{closed ? 'Ведутся технические работы или обновление, пожалуйста попробуйте зайти позже.' : vpn?'Система обнаружила подключение через VPN, прокси или сеть за пределами региона доступа. Отключите VPN и повторите проверку.':'Не удалось связаться с сервером. Если VPN включён, отключите его. Повторяем проверку автоматически.'}</p>
        <div className="az-maintenance-live"><div><i/><span>Автоматическая проверка</span><strong>{remaining} сек.</strong></div><small>{lastChecked ? 'Последняя проверка: '+lastChecked : 'Ожидаем ответа сервера'}</small></div>
        <button className="btn primary" disabled={checking} onClick={() => refresh.current()}>{checking ? 'Проверяем…' : 'Проверить доступность'} <ChevronDown size={18} aria-hidden="true"/></button>
        <div className="az-maintenance-hint"><Bell size={18} aria-hidden="true"/><small>{vpn?'После восстановления доступного подключения сайт откроется автоматически.':'Как только соединение восстановится, сайт откроется автоматически.'}</small></div>
      </section>
      <footer className="az-maintenance-footer">AutoZar1x · Спасибо за терпение</footer>
    </div>
  </main>
}
createRoot(document.getElementById('root')!).render(
  <MaintenanceGate />,
)
