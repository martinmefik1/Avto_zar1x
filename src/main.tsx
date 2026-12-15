import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  UsersRound,
  Bell,
  BookOpen,
  CarFront,
  ChevronDown,
  Crown,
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
import { pagesBuild, mediaRoot } from './runtime.ts'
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
import { Help, Contacts } from './Support.tsx'
import { useUnread } from './Inbox.tsx'
import { activated } from './Account.tsx'

const key = 'autozar1x-guest-v1'
const routes = Object.keys(pages) as Page[]
const icons = {
  overview: LayoutGrid,
  journal: BookOpen,
  costs: Wallet,
  service: Wrench,
  garage: CarFront,
}
function route() {
  const hash = location.hash.slice(1) as Page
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
  const unread = useUnread()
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
            {routes.map((id) => {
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
          {car?.id === demoId ? (
            <button className="exit-demo" onClick={exitDemo}>
              <LogOut size={16} />
              Выйти из демо
            </button>
          ) : (
            <button
              className={'pro ' + (plan !== 'Free' ? 'paid' : '')}
              onClick={() => open({ type: 'pro' })}
            >
              <Crown size={16} />
              {plan === 'Free' ? 'Тарифы' : plan}
            </button>
          )}
          <span className="separator" />
          {pagesBuild && (
            <button
              className="utility"
              aria-label="Сообщество"
              title="Сообщество"
              onClick={() => open({ type: 'community' })}
            >
              <UsersRound size={20} />
            </button>
          )}
          <Help />
          {(car || user) && (
            <button className="bell" aria-label="Уведомления" onClick={() => open({ type: 'bell' })}>
              <Bell size={22} />
              {(alert || unread) && <i />}
            </button>
          )}
          <button className="account" aria-label="Профиль" onClick={() => open({ type: 'profile' })}>
            <Avatar name={name} photo={profile?.avatar} />
            <b>{name?.split(' ')[0] || 'Профиль'}</b>
            <ChevronDown size={16} />
          </button>
        </div>
      </div>
    </header>
  )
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
  const [popup, setPopup] = useState<Popup | null>(null)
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
  useEffect(() => {
    if (!user || plan === 'Free') return
    const expires = plan === 'Pro' ? user.proUntil : user.goUntil
    const update = () => refreshPlan((v) => v + 1)
    const timer = window.setTimeout(update, Math.max(0, Math.min(2147483647, expires - Date.now() + 50)))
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
    setPopup(m)
  }
  function account(data: Snapshot | null) {
    if ((data?.user.id ?? data?.user.email) !== (user?.id ?? user?.email)) setDemoOpen(false)
    setSession(data)
    setGarage(data ? data.garage : guest())
    setPopup(null)
  }
  useEffect(() => {
    async function load() {
      try {
        const paying = new URLSearchParams(location.search).has('payment')
        const data = pagesBuild
          ? localStorage.getItem('az1-auth-v1') || sessionStorage.getItem('az1-auth-v1')
            ? await (await import('./cloud.ts')).resume()
            : null
          : await api<Snapshot | null>('session')
        if (data && location.hash !== '#intro') setIntro(null)
        account(data)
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
              setPopup({ type: 'pro', tier: payment.tier === 'go' ? 'Go' : 'Pro' })
              toast(activated(payment.tier === 'go' ? 'Go' : 'Pro', payment.untilMs))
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
        setFailure(
          pagesBuild &&
            err instanceof Error &&
            !(err instanceof TypeError || err instanceof DOMException || err.name === 'ZodError')
            ? err.message
            : 'Не удалось загрузить гараж. Проверьте подключение к серверу и доступ к хранилищу браузера.',
        )
      } finally {
        setLoading(false)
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
            ? await (await import('./cloud.ts')).storeGarage(parsed.data, session.version)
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
  const current = car ? page : 'welcome'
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
  if (intro === 'first' && (!user || location.hash === '#intro')) {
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
      <Header page={current} exitDemo={exitDemo} />
      <main className={car ? 'frame' : 'frame start-page'} key={current + car?.id + filter}>
        {current === 'welcome' ? (
          <Welcome startDemo={startDemo} />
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
          <span className="tax">ИНН 500124268460</span>
          <Contacts />
          {car && <AboutVideo />}
          {car && (
            <div className="storage">
              {!user && <span>Данные хранятся в этом браузере</span>}
              {car?.id === demoId ? (
                <button onClick={newCar}>Добавить свой автомобиль</button>
              ) : user ? (
                <button onClick={() => open({ type: 'profile' })}>Резервные копии</button>
              ) : (
                <button onClick={() => open({ type: 'auth', register: true })}>Создать аккаунт</button>
              )}
            </div>
          )}
        </footer>
      </main>
      {popup ? (
        <Modal key={popup.type} popup={popup} message={msg} />
      ) : (
        msg && (
          <div role="status" className="toast">
            {msg}
          </div>
        )
      )}
      {intro === 'replay' && <Intro replay finish={() => setIntro(null)} />}
    </Store.Provider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
