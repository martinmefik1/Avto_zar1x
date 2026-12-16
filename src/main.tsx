import { createRoot } from 'react-dom/client'
import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  UsersRound,
  Newspaper,
  Headphones,
  Compass,
  ShieldAlert,
  Bell,
  BookOpen,
  CarFront,
  ChevronDown,
  MapPinned,
  LayoutGrid,
  LogOut,
  Wallet,
  Wrench,
} from 'lucide-react'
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
import { Avatar, Creator } from './Driver.tsx'
import { Modal } from './Modal.tsx'
import '@fontsource-variable/onest'
import './style.css'
import './plans.css'
import './premium.css'
import { Contacts } from './Support.tsx'
import { NotificationPrompt, SupportAlert, useUnread } from './Inbox.tsx'
import { allowed, ping } from './connection.ts'
import { Cookies, SupportPage, setAppearanceTier } from './Preferences.tsx'

import './polish.css'
import { labelPlan, paidTier, TierIcon } from './Tier.tsx'
import { activated } from './Account.tsx'

const Places = lazy(() => import('./Places.tsx'))
const Community = lazy(() => import('./Community.tsx').then((m) => ({ default: m.Community })))
const Useful = lazy(() => import('./Useful.tsx').then((m) => ({ default: m.Useful })))
const key = 'autozar1x-guest-v1'
const routes = Object.keys(pages) as Page[]
const hub: Page[] = pagesBuild
  ? ['news', 'feed', 'community', 'places', 'useful', 'support']
  : ['useful', 'support']
const icons = {
  news: Newspaper,
  feed: Newspaper,
  community: UsersRound,
  places: MapPinned,
  useful: Compass,
  support: Headphones,
  overview: LayoutGrid,
  journal: BookOpen,
  costs: Wallet,
  service: Wrench,
  garage: CarFront,
}
function route() {
  const hash = location.hash.slice(1).split('/')[0] as Page
  return routes.includes(hash) ? hash : 'overview'
}
function guest(): Garage {
  const raw = localStorage.getItem(key)
  return raw ? garageSchema.parse(JSON.parse(raw)) : { selected: '', cars: [] }
}

function Header({ page, exitDemo }: { page: Page | 'welcome'; exitDemo: () => void }) {
  const {
    open,
    go,
    car,
    user,
    plan,
    day,
    garage: { profile },
  } = useApp()
  const name = profile?.name ?? user?.name
  const { unread, supportUnread, support, dismissSupport } = useUnread()
  const alert = car && (schedule(car, day).some((s) => s.soon) || car.condition !== 'ok')
  return (
    <header>
      <div className="frame top">
        <button className="wordmark" aria-label="AutoZar1x" onClick={() => go('overview')}>
          <svg viewBox="0 0 47 34" aria-hidden="true">
            <path fill="currentColor" d={logoPath} />
          </svg>
          <span>AutoZar1x</span>
        </button>
        {car && (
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
          {(car || user) && (
            <button className="bell" aria-label="Уведомления" onClick={() => open({ type: 'bell' })}>
              <Bell size={22} />
              {(alert || unread) && <i className={supportUnread ? 'support-dot' : undefined} />}
            </button>
          )}
          {car?.id === demoId ? (
            <button className="exit-demo" onClick={exitDemo}>
              <LogOut size={16} />
              Выйти из демо
            </button>
          ) : !user || (plan === 'Free' && !user.owner) ? (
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
                style={{ pointerEvents: 'none' }}
              >
                <TierIcon level={user.owner ? 'OWNER' : plan} size={14} />
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="hub-wrap">
        <div className="frame hub" role="navigation" aria-label="Разделы сайта">
          {hub.map((id) => {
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
      </div>
      {support && <SupportAlert key={support.id} notice={support} close={dismissSupport} view={() => { dismissSupport(); open({ type: 'bell' }) }} />}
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
  return <div className="splash az-blocked"><img alt="AutoZar1x" src={mediaRoot+'icon.svg'} width="56"/><section className="az-blocked-panel"><div className="az-blocked-icon"><ShieldAlert size={36}/></div>
    <h1>{seconds?'Доступ временно ограничен':'Срок блокировки истёк'}</h1>
    <div className="az-blocked-reason"><small>Причина:</small><p>{activeReason}</p></div>
    <div className="az-blocked-timer"><small>{seconds?'До окончания блокировки':'Блокировка завершена'}</small><strong>{days?days+' д. ':''}{clock}</strong><small>До {new Date(activeUntil).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</small></div>
    <p>{seconds?'Если считаете ограничение ошибочным, обратитесь в поддержку.':'Проверяем доступ на сервере. Сайт откроется автоматически после подтверждения.'}</p>
    <div className="az-check-status" role="status"><i/>{status}</div><button className="btn primary full" onClick={()=>void check()}>Проверить статус сейчас</button></section><Contacts/>
    <button className="text-button" onClick={()=>{localStorage.removeItem('az1-auth-v1');sessionStorage.removeItem('az1-auth-v1');location.reload()}}>Выйти из аккаунта</button>
  </div>
}
function App() {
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
    timeout.current = window.setTimeout(() => setMessage(''), 4600)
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
        if(!data && ['feed','community'].includes(route())) {history.replaceState(null,'',location.pathname+location.search+'#overview');setPage('overview')}
        if (new URLSearchParams(location.search).has('recover')) {
          history.replaceState(null, '', location.pathname + location.hash)
          setIntro(null)
          setPopup({type:'supportReset'})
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
              toast(activated(labelPlan(paidTier(payment.tier)), payment.untilMs))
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
  const current = car || hub.includes(page) ? page : 'welcome'
  if (denied)
    return (
      <div className="splash denied">
        <ShieldAlert size={49} />
        <h1>Отключите VPN</h1>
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
        <img alt="" src={mediaRoot + 'icon.svg'} width="56" />
        {failure || 'Загрузка гаража…'}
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
      <Header page={current} exitDemo={exitDemo} />
      <main
        className={hub.includes(page) ? 'frame hub-page' : car ? 'frame' : 'frame start-page'}
        key={current + car?.id + filter}
      >
        {hub.includes(page) ? (
          <>
            <div className="hub-heading">
              <h1>{page === 'feed' ? 'Лента публикаций' : pages[page]}</h1>
            </div>
            <Suspense fallback={<p role="status">Открываем раздел…</p>}>
              {page === 'places' ? (
                <Places />
              ) : page === 'useful' ? (
                <Useful />
              ) : page === 'support' ? (
                <SupportPage full />
              ) : (
                <Community key={page} feedOnly={page === 'feed'} newsOnly={page === 'news'} />
              )}
            </Suspense>
          </>
        ) : current === 'welcome' ? (
          <Welcome startDemo={startDemo} cookie={!popup && !intro ? <Cookies /> : null} />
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
        <footer>
          <Creator />
          <button className="docs-link" onClick={() => open({ type: 'legal' })}>
            Документы и cookie
          </button>
          <span className="tax">ИНН 500124268460</span>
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
        </footer>
      </main>
      {current !== 'welcome' && !popup && !intro && <Cookies />}
      </>}
      {!popup && !intro && <NotificationPrompt />}
      {popup ? (
        <Modal key={popup.type} popup={popup} message={msg} />
      ) : (
        msg && (
          <div
            role="status"
            className={
              msg === 'С возвращением!' || msg === 'Добро пожаловать!' ? 'welcome-toast' : 'toast'
            }
          >
            {msg}
          </div>
        )
      )}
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
createRoot(document.getElementById('root')!).render(
  <SiteGuard>
    <App />
  </SiteGuard>,
)
