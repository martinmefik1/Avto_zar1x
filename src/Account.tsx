import {RecoveryTimer} from './RecoveryTimer.tsx'
import { Contacts } from './Support.tsx'
import { BadgeCheck, CreatorMark,  ScanLine  } from './BrandIcons.tsx'
import { SettingsRows, legal } from './Preferences.tsx'
import { mediaRoot, pagesBuild, closedBeta } from './runtime.ts'
import { useEffect, useState, useRef, type FormEvent } from 'react'
import {
  Play,
  Check,
  TicketPercent,
  ChevronRight,
  ArrowRight,
  Download,
  Upload,
  LogOut,
  Ticket,
  Trash2,
  RefreshCw,
  Send,
  KeyRound,
} from './BrandIcons.tsx'
import { labelPlan, paidTier, TierIcon } from './Tier.tsx'
import { demoId, garageSchema, planLimits, planPrice, planFor, type Snapshot } from '../shared/model.ts'
import { type Forecast, forecast, journalCSV } from '../server/report.ts'
import { api, useApp, fmt, showDate, money, download } from './context.ts'
import { Creator, ProfileSummary, CreatorLinkSettings } from './Driver.tsx'
import { Field, Actions } from './EntryForm.tsx'

export function Auth({
  register,
  thenPro,
  thenCar,
}: {
  register: boolean
  thenPro?: boolean
  thenCar?: boolean
}) {
  const { account, open, toast, run, garage, busy } = useApp()
  const [byWord, useWord] = useState(false)
  const [reset, setReset] = useState(false)
  const [email, setEmail] = useState('')
  const [mfa,setMfa]=useState(false)
  const [otp,setOtp]=useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const password = String(fd.get('password'))
    const address = email.trim().toLowerCase()
    const invite = String(fd.get('invite') || '').trim().toLowerCase()
    const slug = String(fd.get('slug') || '').trim().toLowerCase()
    const nickname = String(fd.get('nickname') || '').trim()
    if (pagesBuild && register && (!/^[a-z0-9_]{3,24}$/.test(slug) || !nickname || !fd.has('sharing')))
      return toast('Укажите уникальный ID, имя и подтвердите публикацию профиля.')
    if (closedBeta && pagesBuild && register && !/^[a-f0-9]{32}$/.test(invite))
      return toast('Для регистрации нужен действующий код приглашения.')
    const word =
      pagesBuild && (register || (reset && byWord)) ? String(fd.get('word') || '').trim() : undefined
    const code = reset && !byWord ? String(fd.get('code')).trim() : undefined
    if (
      word !== undefined &&
      (Array.from(word).length < 5 ||
        word.toLowerCase() === password.toLowerCase() ||
        word.toLowerCase() === address)
    )
      return toast('Придумайте отдельную кодовую фразу от 5 символов.')
    if (reset && !byWord && !code) return toast('Укажите резервный код.')
    if ((register || reset) && password !== fd.get('repeat'))
      return toast('Пароли не совпадают. Повторите пароль.')
    if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) return toast('Введите электронную почту.')
    if (register && (!fd.has('privacy') || !fd.has('offer')))
      return toast(
        'Для регистрации прочитайте оферту и отдельно подтвердите согласие на обработку данных.',
      )
    void run(async () => {
      const cars = garage.cars.filter((c) => c.id !== demoId)
      const initial = {
        profile: garage.profile,
        cars,
        selected: cars.find((c) => c.id === garage.selected)?.id ?? cars[0]?.id ?? '',
      }
      const result = pagesBuild
        ? await (await import('./cloud.ts')).signIn(register, address, password, initial, code, word, invite, slug, nickname).catch(e=>{if(e instanceof Error&&e.message==='AZ_MFA_REQUIRED'){setMfa(true);return null}throw e})
        : await api<Snapshot>(register ? 'register' : 'login', {
            email: address,
            password,
            name: garage.profile?.name || 'Водитель',
            garage: register ? initial : undefined,
          })
      if(!result)return
      if (register) localStorage.removeItem('autozar1x-guest-v1')
      const add = thenCar && !result.garage.cars.some((c) => c.id !== demoId)
      const needsCode = pagesBuild && (register || reset)
      const recovery =
        'recovery' in result && typeof result.recovery === 'string' ? result.recovery : null
      if ('recovery' in result) delete result.recovery
      account(result, true)
      const greet = () => toast(register ? 'Добро пожаловать!' : 'С возвращением!')
      let thenProfile = pagesBuild && register
      if (pagesBuild && !register && !result.user.owner) {
        try {
          const identity = await (await import('./cloud.ts')).social<{ mine?: string }>('privacy')
          thenProfile = !identity.mine || !result.garage.profile?.name
        } catch { /* The profile editor remains available manually. */ }
      }
      if (recovery) {
        open({ type: 'recovery', code: recovery, thenCar: add, thenPro, thenProfile })
        greet()
        return
      }
      if (thenProfile) open({ type: 'editProfile', editing: !!result.garage.profile?.name })
      else if (add) open({ type: 'car' })
      else if (thenPro) open({ type: 'pro' })
      greet()
      if (needsCode) toast('Не удалось получить резервный код. Выпустите новый в профиле.')
    })
  }
  if(mfa)return <form className="stack az-mfa az-mfa-panel" onSubmit={e=>{e.preventDefault();void run(async()=>{const result=await (await import('./cloud.ts')).completeMfa(otp);account(result,true);toast('Вход подтверждён')})}}><div className="az-mfa-heading"><span className="az-mfa-icon"><ScanLine size={26}/></span><div><h3>Подтверждение входа</h3><span className="az-mfa-status is-on">Защищённый вход</span></div></div><p>Откройте приложение-аутентификатор и введите текущий шестизначный код для AutoZar1x.</p><Field title="Код из 6 цифр"><input className="az-mfa-otp" placeholder="000000" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))} required/></Field><button className="btn primary" disabled={busy||otp.length!==6}>Подтвердить</button><button type="button" className="text-button" onClick={()=>{setMfa(false);setOtp('')}}>Назад</button></form>
  return (
    <>
      {thenCar && (
        <p>Зарегистрируйтесь или войдите, чтобы добавить автомобиль и сохранить его в личном гараже.</p>
      )}
      <div className="auth-tabs">
        {[true, false].map((signup) => (
          <button
            key={String(signup)}
            disabled={busy}
            aria-pressed={signup === register}
            onClick={() => {
              setReset(false)
              if (signup !== register) open({ type: 'auth', register: signup, thenPro, thenCar })
            }}
          >
            {signup ? 'Регистрация' : 'Войти'}
          </button>
        ))}
      </div>
      <form onSubmit={submit} key={String(register) + reset}>
        <div className="stack">
          <Field title="Электронная почта">
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="name@example.com"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={240}
            />
          </Field>
          {closedBeta && pagesBuild && !reset && (
            <Field title={register ? 'Код приглашения' : 'Код приглашения (если доступ ещё не открыт)'}>
              <input name="invite" type="password" autoComplete="off" minLength={32} maxLength={32} pattern="[a-fA-F0-9]{32}" required={register} />
            </Field>
          )}
          {pagesBuild && register && <>
            <Field title="Уникальный ID">
              <input name="slug" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]{3,24}" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Например, motorist_77" />
              <small>От 3 до 24 латинских букв, цифр или _. ID можно менять только один раз в год.</small>
            </Field>
            <Field title="Имя или псевдоним"><input name="nickname" required maxLength={42} defaultValue={garage.profile?.name} /></Field>
            <label className="share-check"><input name="sharing" type="checkbox" required /><span>Разрешаю публикацию ID и имени по <a href={legal('sharing')} target="_blank" rel="noreferrer">условиям сообщества</a>.</span></label>
          </>}
          {reset && (
            <div className="auth-tabs">
              {['Резервный код', 'Кодовое слово'].map((l, i) => (
                <button type="button" key={l} aria-pressed={byWord === !!i} onClick={() => useWord(!!i)}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {reset && !byWord && (
            <Field title="Одноразовый резервный код">
              <input
                autoComplete="off"
                name="code"
                spellCheck={false}
                required
                maxLength={60}
                placeholder="Код, полученный при регистрации"
              />
            </Field>
          )}
          <Field title={reset ? 'Новый пароль' : 'Пароль'}>
            <input
              name="password"
              placeholder="Не менее 8 символов"
              type="password"
              autoComplete={register || reset ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          {(register || reset) && (
            <Field title="Повторите пароль">
              <input
                name="repeat"
                placeholder="Ещё раз тот же пароль"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
              />
            </Field>
          )}
          {pagesBuild && (register || (reset && byWord)) && (
            <Field title={register ? 'Придумайте кодовое слово' : 'Кодовое слово'}>
              <input
                name="word"
                type="password"
                autoComplete="off"
                minLength={5}
                maxLength={128}
                placeholder="Секретная фраза от 5 символов"
                required
              />
              {register && (
                <small>
                  Для восстановления доступа. Выберите длинную фразу, которую знаете только вы.
                  Используйте её отдельно от пароля.
                </small>
              )}
            </Field>
          )}
        </div>
        {reset && (
          <div className="recover-help">
            Нет ни кода, ни кодового слова? Обратитесь в поддержку. <Contacts />
          </div>
        )}
        <p className="hint">
          {register
            ? (garage.cars.some((c) => c.id !== demoId) ? 'Текущий гараж перенесётся в аккаунт. ' : '') +
              'Письмо с подтверждением не потребуется. ' +
              (pagesBuild ? 'После регистрации сохраните резервный код.' : 'Сохраните пароль.')
            : reset
              ? 'Пароль и резервный код изменятся. Данные гаража сохранятся.'
              : 'Используйте почту и пароль, указанные при регистрации.'}
        </p>
        {register && (
          <div className="consents">
            <label>
              <input type="checkbox" name="offer" />
              <span>
                Принимаю{' '}
                <a href={legal('offer')} target="_blank" rel="noreferrer">
                  публичную оферту
                </a>
              </span>
            </label>
            <label>
              <input type="checkbox" name="privacy" />
              <span>
                Даю{' '}
                <a href={legal('consent')} target="_blank" rel="noreferrer">
                  согласие на обработку персональных данных
                </a>
                .{' '}
                <a href={legal('privacy')} target="_blank" rel="noreferrer">
                  Политика обработки
                </a>
              </span>
            </label>
          </div>
        )}
        <Actions
          progress={register ? 'Регистрируем…' : reset ? 'Восстанавливаем…' : 'Авторизируем…'}
          label={
            busy
              ? 'Подождите…'
              : reset
                ? 'Сменить пароль и войти'
                : register
                  ? 'Создать аккаунт'
                  : 'Войти в аккаунт'
          }
        />
      </form>
      {pagesBuild && !register && (
        <button disabled={busy} className="text-button center" onClick={() => setReset(!reset)}>
          {reset ? 'Вспомнил пароль' : 'Забыли пароль?'}
        </button>
      )}
      {pagesBuild&&!register&&<button className="text-button center" onClick={()=>open({type:'support',category:'reset'})}>Сбросить пароль через поддержку</button>}
    </>
  )
}

export function Recovery({
  code,
  thenCar,
  thenPro,
  thenProfile,
}: {
  code: string
  thenCar?: boolean
  thenPro?: boolean
  thenProfile?: boolean
}) {
  const { open, toast } = useApp()
  return (
    <>
      <p>
        Сохраните код в менеджере паролей. Он понадобится, если вы забудете пароль и захотите вернуть
        доступ ко всем записям.
      </p>
      <div className="backup-code">
        <code>{code}</code>
        <button
          className="text-button center"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              toast('Код скопирован')
            } catch {
              toast('Выделите код и скопируйте вручную.')
            }
          }}
        >
          Скопировать код
        </button>
      </div>
      <small>
        Код действует один раз. Не передавайте его другим людям. В профиле можно выпустить новый.
      </small>
      <button
        className="btn primary full"
        onClick={() => open(thenProfile ? { type: 'editProfile', editing: false } : thenCar ? { type: 'car' } : thenPro ? { type: 'pro' } : null)}
      >
        {thenProfile ? 'Заполнить профиль' : thenCar ? 'Перейти к автомобилю' : 'Готово'}
      </button>
    </>
  )
}
export function Profile() {
  const { user, account, toast, open, plan, run, watchIntro, busy } = useApp()
  function logout(remove = false) {
    void run(async () => {
      if (pagesBuild) await (await import('./cloud.ts')).logout(remove)
      else await api(remove ? 'account' : 'logout', {}, remove ? 'DELETE' : 'POST')
      account(null, true)
      toast(remove ? 'Аккаунт удалён' : 'Вы вышли из аккаунта')
    })
  }
  return (
    <>
      <ProfileSummary />
      <CreatorLinkSettings/>
      {!user && (
        <p className="hint">
          Войдите, чтобы пользоваться личным гаражом на разных устройствах. Демо доступно без входа.
        </p>
      )}
      {!user && (
        <div className="actions">
          <button className="btn primary" onClick={() => open({ type: 'auth', register: true })}>
            Создать аккаунт
          </button>
          <button className="btn secondary" onClick={() => open({ type: 'auth' })}>
            Войти
          </button>
        </div>
      )}
      <div className="section-list tier-row">
        <button className="row" onClick={() => open({ type: 'pro' })}>
          {!user?.owner && plan === 'Free' ? (
            <Ticket size={20} />
          ) : (
            <TierIcon level={user?.owner ? 'OWNER' : plan} size={20} />
          )}
          <b className="row-main tier-label">
            {user?.owner ? (
              <span className="az-verified-sender">Официальный аккаунт · бессрочный доступ</span>
            ) : plan === 'Free' ? (
              'Тарифы и промокоды'
            ) : (
              'Моя подписка · ' + labelPlan(plan)
            )}
          </b>
          <ChevronRight size={17} />
        </button>
      </div>
      <SettingsRows />
      <section className="about-project" aria-labelledby="about-title">
        <button onClick={watchIntro} disabled={busy} aria-haspopup="dialog">
          <span className="about-play">
            <Play size={17} fill="currentColor" />
          </span>
          <span>
            <b id="about-title">О проекте</b>
            <span>Смотреть ещё раз</span>
          </span>
          <img src={mediaRoot + 'intro/signal.webp'} alt="" width="368" height="184" />
          <small>0:10</small>
        </button>
      </section>
      <Creator />
      <div className="section-list signout">
        {user && (
          <>
            <button className="row" onClick={() => logout()}>
              <LogOut size={20} />
              Выйти
            </button>
            <button
              className="row red"
              onClick={() =>
                open({
                  type: 'confirm',
                  title: 'Удалить аккаунт?',
                  description:
                    'Все автомобили, записи, напоминания и оставшиеся дни подписки будут потеряны. Это действие нельзя отменить.',
                  action: () => logout(true),
                })
              }
            >
              <Trash2 size={20} />
              Удалить аккаунт
            </button>
          </>
        )}
      </div>
    </>
  )
}
export function Backups() {
  const { user, garage, open, day, plan, run, toast, save } = useApp()
  return (
    <div className="section-list">
      <button
        className="row"
        onClick={() =>
          void run(async () => {
            const data =
              user && pagesBuild
                ? await (await import('./cloud.ts')).backup(garage)
                : JSON.stringify(garage)
            download(data, 'application/json', 'AutoZar1x-' + day + '.json')
            if (user && pagesBuild) toast('Копия зашифрована. Открыть её можно только в этом аккаунте.')
          })
        }
      >
        <Download size={20} />
        Скачать резервную копию
      </button>
      <label className="row file">
        <Upload size={20} />
        Восстановить из копии
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            try {
              if (file.size > 11_300_000) throw Error()
              const raw = JSON.parse(await file.text())
              if (raw?.alg && (!user || !pagesBuild))
                return toast('Войдите в аккаунт, в котором создана зашифрованная копия.')
              const data = raw?.alg
                ? await (await import('./cloud.ts')).restore(raw)
                : garageSchema.parse(raw)
              if (!user && data.cars.some((c) => c.id !== demoId))
                return toast('Сначала войдите в аккаунт. Затем выберите файл ещё раз.')
              if (data.cars.length > Math.max(planLimits[plan], garage.cars.length))
                return open({ type: 'pro', tier: data.cars.length === 2 ? 'Go' : 'Pro' })
              open({
                type: 'confirm',
                title: 'Восстановить гараж?',
                description:
                  'Гараж и журнал будут заменены данными из файла. ' +
                  (data.profile ? 'Профиль также будет восстановлен. ' : '') +
                  'Автомобилей в копии — ' +
                  data.cars.length +
                  '.',
                positive: 'Восстановить',
                action: () =>
                  save({ ...data, profile: data.profile ?? garage.profile }, 'Гараж восстановлен'),
              })
            } catch {
              toast('Проверьте файл и аккаунт, из которого была сохранена копия.')
            }
          }}
        />
      </label>
    </div>
  )
}
const benefits = {
  Lite: [
    'До 3 постов в месяц в сообществе',
    'Один автомобиль с журналом расходов',
    'Месячный бюджет, остаток на день и предупреждения о перерасходе',
  ],
  Go: [
    ...(pagesBuild ? ['До 5 постов в месяц в сообществе'] : []),
    'Два автомобиля с отдельными журналами',
    'Месячный бюджет, остаток на день и предупреждения о перерасходе',
  ],
  Pro: [
    'Проверка сметы СТО по журналу и плану ТО',
    'Сканер чеков с защитой от повторного учёта',
    ...(pagesBuild ? ['Публикации без месячного лимита'] : []),
    'Всё из Go и до 15 автомобилей',
    'Стоимость поездки и проверка сроков ТО до выезда',
    'Сервисная книжка для продажи без VIN и номера',
    'Прогноз расходов на 30 дней и журнал в CSV',
  ],
}
export function until(ms: number) {
  return ms >= 8640000000000000
    ? 'бессрочно'
    : 'до ' +
        new Date(ms).toLocaleString('ru-RU', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Europe/Moscow',
        }) +
        ' МСК'
}
export function activated(tier: string, ms: number) {
  return 'Подписка ' + tier + ' активирована ' + until(ms)
}
function AnimatedPrice({amount}:{amount:number}){const [value,setValue]=useState(amount);const previous=useRef(amount);useEffect(()=>{const from=previous.current;if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.motion==='off'){previous.current=amount;setValue(amount);return}let frame=0;const start=performance.now();const tick=(now:number)=>{const t=Math.min(1,(now-start)/320);const next=Math.round(from+(amount-from)*(1-Math.pow(1-t,3)));previous.current=next;setValue(next);if(t<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[amount]);return <span className="az-price-value">{money(value)}</span>}
export function Pro({ tier }: { tier?: 'Lite' | 'Go' | 'Pro' }) {
  const { user, plan, pro, car, run, account, open, toast, busy } = useApp()
  const [selected, select] = useState(tier ?? (plan === 'Free' ? 'Pro' : plan))
  const [period, chooseTerm] = useState<'month' | 'year'>('month')
  const annual = period === 'year'
  const [accept, agree] = useState(false)
  const [code, setCode] = useState('')
  const [sbp, configure] = useState<{ ready?: boolean; test?: boolean }>({})
  useEffect(() => {
    if (pagesBuild && user)
      void import('./cloud.ts')
        .then((c) => c.sbp('config'))
        .then(configure)
        .catch(() => {})
  }, [user?.id])
  function update(op: 'redeem' | 'pay' | 'check') {
    void run(async () => {
      if (pagesBuild && op === 'pay') {
        const r = await (await import('./cloud.ts')).sbp('create', selected, undefined, period)
        if (!r.url) throw Error('Ссылка на оплату недоступна.')
        if (r.id) localStorage.setItem('az-order-' + user?.id, r.id)
        location.assign(r.url)
        return
      }
      const pending = pagesBuild && op === 'check' ? localStorage.getItem('az-order-' + user?.id) : null
      const checked = pending
        ? await (await import('./cloud.ts')).sbp('check', undefined, pending)
        : null
      if (checked?.canceled || checked?.paid) localStorage.removeItem('az-order-' + user?.id)
      if (op === 'pay') {
        const { url } = await api<{ url: string }>('billing/pay', {})
        location.assign(url)
        return
      }
      const result = pagesBuild
        ? await (
            await import('./cloud.ts')
          ).activate(op === 'check' ? 'status' : op, op === 'redeem' ? code.trim() : undefined)
        : await api<Snapshot>('billing/' + op, op === 'redeem' ? { promo: code.trim() } : {})
      const active = planFor(result.user)
      account(result)
      open({ type: 'pro' })
      select(active === 'Free' ? 'Pro' : active)
      setCode('')
      if(pagesBuild&&op==='redeem'){window.dispatchEvent(new Event('az-inbox'));return}
      const upgraded = result.user.proUntil > (user?.proUntil || 0)
      const gained = upgraded ? 'Pro' : result.user.goUntil > (user?.goUntil || 0) ? 'Go' : 'Лайт'
      const valid = upgraded
        ? result.user.proUntil
        : gained === 'Go'
          ? result.user.goUntil
          : result.user.liteUntil || 0
      toast(
        checked?.paid && checked.test
          ? 'Тестовый платёж подтверждён. Реальная подписка не начислена.'
          : checked?.paid && checked.untilMs
          ? activated(labelPlan(paidTier(checked.tier)), checked.untilMs)
          : checked?.canceled
            ? 'Оплата отменена.'
            : checked
              ? 'Платёж пока не подтверждён.'
              : op === 'redeem' ||
                  upgraded ||
                  (result.user.liteUntil || 0) > (user?.liteUntil || 0) ||
                  result.user.goUntil > (user?.goUntil || 0)
                ? activated(gained, valid)
                : 'Статус подписки обновлён',
      )
    })
  }
  return (
    <>
      {user && plan !== 'Free' && (
        <div className="active-plan" role="status">
          <strong>
            <Check size={18} />
            {user.owner ? (
              <>
                <span className="owner-mark az-owner-symbol" title="Создатель AutoZar1x" aria-label="Создатель AutoZar1x"><CreatorMark size={18}/></span> Бессрочный доступ
              </>
            ) : (
              <>
                {labelPlan(plan)} активна{' '}
                {until(pro ? user.proUntil : plan === 'Lite' ? user.liteUntil || 0 : user.goUntil)}
              </>
            )}
          </strong>
          {plan !== 'Lite' && (user.liteUntil || 0) > Math.max(user.proUntil, user.goUntil) && (
            <small>Затем Лайт {until(user.liteUntil!)}</small>
          )}
          {pro && user.goUntil > user.proUntil && (
            <small>Затем Go {until(user.goUntil)} · Дни Go сохранены</small>
          )}
        </div>
      )}
      {pagesBuild && (
        <div className="auth-tabs frequency">
          <button aria-pressed={!annual} onClick={() => chooseTerm('month')}>
            Месяц
          </button>
          <button aria-pressed={annual} onClick={() => chooseTerm('year')}>
            Год · −17%
          </button>
        </div>
      )}
      <div className="plan-options" role="group" aria-label="Сравнить тарифы">
        {(pagesBuild ? (['Lite', 'Go', 'Pro'] as const) : (['Go', 'Pro'] as const)).map((t) => (
          <button
            className={'plan-choice ' + t.toLowerCase() + '-plan'}
            key={t}
            aria-pressed={selected === t}
            onClick={() => select(t)}
          >
            <b>
              <TierIcon level={t} />
              {labelPlan(t)}
            </b>
            <span>
              <AnimatedPrice amount={annual ? planPrice[t]*10 : t==='Pro'&&user?.price?user.price:planPrice[t]}/>{' '}
              <small>{annual ? '/ год' : '/ мес.'}</small>
            </span>
          </button>
        ))}
      </div>
      {pagesBuild && (
        <div className="savings">
          {annual
            ? 'Экономия ' +
              money(planPrice[selected] * 2) +
              ' в сравнении с 12 платежами. Около ' +
              money(Math.round((planPrice[selected] * 10) / 12)) +
              ' в месяц.'
            : 'Год за цену 10 месяцев. Выгода ' + money(planPrice[selected] * 2) + '.'}
        </div>
      )}
      {selected === 'Pro' && (
        <div className="scan-ad">
          <ScanLine />
          <span>
            <b>Из чека в журнал за секунды</b>
            <small>
              Сканируйте QR-код. Дата и сумма заполнятся автоматически. Повторный чек заметим до
              сохранения.
            </small>
          </span>
        </div>
      )}
      <ul className="plan-benefits" aria-live="polite">
        {benefits[selected].map((item) => (
          <li key={item}>
            <Check size={17} />
            {item}
          </li>
        ))}
      </ul>
      {user && car && plan !== 'Free' && (
        <div className="plan-shortcuts">
          <button onClick={() => open({ type: 'budget' })}>
            Бюджет на месяц <ArrowRight size={16} />
          </button>
          {pro && (
            <>
              <button onClick={() => open({ type: 'estimate' })}>
                Проверка сметы <ArrowRight size={16} />
              </button>
              <button onClick={() => open({ type: 'entry', kind: 'other', scan: true })}>
                Сканер чеков <ArrowRight size={16} />
              </button>
              <button onClick={() => open({ type: 'trip' })}>
                План поездки <ArrowRight size={16} />
              </button>
              <button onClick={() => open({ type: 'book' })}>
                Сервисная книжка <ArrowRight size={16} />
              </button>
              <button onClick={() => open({ type: 'report' })}>
                Открыть прогноз и отчёт <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      )}
      <div className="stack">
        {!user ? (
          <>
            <p className="hint">
              Войдите для активации промокода. Бесплатный тариф рассчитан на один автомобиль.
            </p>
            <button
              className="btn primary"
              onClick={() => open({ type: 'auth', register: true, thenPro: true })}
            >
              Создать аккаунт
            </button>
            <button className="btn secondary" onClick={() => open({ type: 'auth', thenPro: true })}>
              Войти и ввести промокод
            </button>
          </>
        ) : (
          <>
            <form
              className="promo-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (!busy && code.trim()) update('redeem')
              }}
            >
              <label htmlFor="promo">
                <TicketPercent size={19} /> Промокод
              </label>
              <div>
                <input
                  id="promo"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Введите код"
                  maxLength={80}
                  required
                />
                <button className="btn secondary" type="submit" disabled={busy || !code.trim()}>
                  Активировать
                </button>
              </div>
              <small>Тариф и срок заданы в коде. Оставшиеся дни сохранятся.</small>
            </form>
            {pagesBuild && sbp.ready ? (
              <>
                <label className="accept-offer">
                  <input type="checkbox" checked={accept} onChange={(e) => agree(e.target.checked)} />
                  Принимаю{' '}
                  <a target="_blank" rel="noreferrer" href={legal('offer')}>
                    условия оферты
                  </a>
                </label>
                <button className="btn primary" disabled={busy || !accept} onClick={() => update('pay')}>
                  {sbp.test ? 'Тестовая оплата картой' : 'Оплатить по СБП'} ·{' '}
                  <AnimatedPrice amount={planPrice[selected]*(annual?10:1)}/>
                </button>
              </>
            ) : !pagesBuild && user.price && selected === 'Pro' ? (
              <button className="btn primary" disabled={busy} onClick={() => update('pay')}>
                Оплатить на 30 дней за {money(user.price)}
              </button>
            ) : (
              <small>Оплата по СБП временно недоступна. Можно активировать промокод.</small>
            )}
            <small>Разовый платёж за {annual ? 365 : 30} дней без автопродления.</small>
            {(pagesBuild || user.price) && (
              <button className="text-button center" disabled={busy} onClick={() => update('check')}>
                <RefreshCw size={15} />
                {pagesBuild ? 'Обновить статус' : 'Проверить платёж'}
              </button>
            )}
          </>
        )}
      </div>
    </>
  )
}
export function Report() {
  const { car, day } = useApp()
  const [result, set] = useState<Forecast>()
  const [error, fail] = useState('')
  const url = 'report/' + car.id
  useEffect(() => {
    const request = pagesBuild
      ? import('./cloud.ts').then(async (cloud) => {
          await cloud.requirePro()
          return forecast(car, day)
        })
      : api<Forecast>(url + '?date=' + day)
    request.then(set).catch((e) => fail(e.message))
  }, [url, day])
  if (!result) return <p>{error || 'Считаем прогноз…'}</p>
  return (
    <>
      <p>{car.name} · ближайшие 30 дней</p>
      <h2 className="lime">{money(result.sum)}</h2>
      <dl>
        <div>
          <dt>Повседневные расходы</dt>
          <dd>{money(result.daily)}</dd>
        </div>
        <div>
          <dt>Ожидаемый пробег</dt>
          <dd>{result.km != null ? fmt(result.km) + ' км' : 'Недостаточно данных'}</dd>
        </div>
        {result.tasks.map((t) => (
          <div key={t.id}>
            <dt>
              {t.title}
              <small>{t.late ? 'Пора выполнить' : showDate(t.when, true)}</small>
            </dt>
            <dd>{t.budget ? money(t.budget) : 'Без оценки'}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">
        Оценка по заправкам, мойке и парковке за последние 90 дней и бюджетам ближайших работ. Срок по
        пробегу приблизительный. Работы без цены не входят в сумму.
      </p>
      {pagesBuild ? (
        <>
          <small>CSV содержит записи и заметки в открытом виде. Храните файл в безопасном месте.</small>
          <button
            className="btn primary full"
            onClick={() => download(journalCSV(car), 'text/csv;charset=utf-8', 'AutoZar1x.csv')}
          >
            <Download size={18} />
            Выгрузить журнал в CSV
          </button>
        </>
      ) : (
        <a className="btn primary full" href={'./api/' + url + '/csv'} download>
          <Download size={18} />
          Выгрузить журнал в CSV
        </a>
      )}
    </>
  )
}

type SupportResetState = {email:string;ticket:string;browser:string;expires:number;step:'verify'|'code';web?:boolean}
const supportResetStorage='az-support-reset-v1'
export function restoreSupportReset():SupportResetState|null {
  try {
    const saved=JSON.parse(sessionStorage.getItem(supportResetStorage)||localStorage.getItem(supportResetStorage)||'null') as SupportResetState|null
    if(saved&&saved.expires>Date.now()&&/^[a-f0-9]{32}$/.test(saved.ticket)&&/^[a-f0-9]{64}$/.test(saved.browser))return saved
    sessionStorage.removeItem(supportResetStorage)
    localStorage.removeItem(supportResetStorage)
  }catch{}
  return null
}
function randomHex(bytes:number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),n=>n.toString(16).padStart(2,'0')).join('')
}
export function SupportReset(){
  const {run,busy,toast,garage,account,open,user}=useApp()
  const [request,setRequest]=useState<SupportResetState|null>(restoreSupportReset)
  const [email,setEmail]=useState(request?.email||'')
  const [checkedCode,setCheckedCode]=useState('')
  const [method,setMethod]=useState<'telegram'|'word'>('telegram')
  const remember=(next:SupportResetState|null)=>{
    setRequest(next)
    try {
      if(next){sessionStorage.setItem(supportResetStorage,JSON.stringify(next));if(next.web)localStorage.removeItem(supportResetStorage);else localStorage.setItem(supportResetStorage,JSON.stringify(next))}
      else {sessionStorage.removeItem(supportResetStorage);localStorage.removeItem(supportResetStorage);setCheckedCode('')}
    }catch{}
  }
  const telegram='https://t.me/AutoZar1xAdminBot'
  const [draft,setDraft]=useState('')
  const [chat,setChat]=useState<{rows:{id:number;body:string;direction:string;created_at:string}[];state:string;rating?:number;code?:string;validUntil?:string;receipt?:string}>({rows:[],state:'new'})
  const codeBox=useRef<HTMLDivElement>(null)
  const ack=useRef('')
  useEffect(()=>{
   const el=codeBox.current,receipt=chat.receipt
   if(!el||!chat.code||!request?.web||checkedCode||method!=='telegram'||!receipt||ack.current===receipt)return
   const send=()=>{
    if(document.hidden||ack.current===receipt)return
    const box=el.getBoundingClientRect()
    if(box.width===0||box.height===0||box.bottom<0||box.top>=innerHeight)return
    ack.current=receipt
    void import('./cloud.ts').then(c=>c.supportResetChat(request.email,request.ticket,request.browser,'history',{nonce:receipt})).catch(()=>{ack.current=''})
   }
   let visible=false
   const observer=new IntersectionObserver(entries=>{visible=(entries[0]?.intersectionRatio||0)>=.45;if(visible)send()},{threshold:[0,.45]})
   observer.observe(el)
   el.scrollIntoView({block:'center'})
   const timer=setInterval(()=>{if(visible)send()},3500)
   return()=>{observer.disconnect();clearInterval(timer)}
  },[chat.code,chat.receipt,method,checkedCode,request])
  const [chatError,setChatError]=useState('')
  const nonce=useRef<{text:string;id:string}|null>(null)
  const chatRef=useRef<HTMLDivElement>(null)
  const [rating,setRating]=useState('')
  const refreshChat=useRef(()=>{})
  useEffect(()=>{
    if(!request?.web)return
    let live=true,running=false,reload=false
    const poll=async()=>{
      if(!live||document.hidden)return
      if(running){reload=true;return}
      running=true
      try{
        const c=await import('./cloud.ts')
        const next=await c.supportResetChat<typeof chat>(request.email,request.ticket,request.browser,'history')
        if(live&&!reload){setChat(next);setChatError('')}
      }catch(e){if(live)setChatError(e instanceof Error?e.message:'Не удалось загрузить чат')}
      finally{running=false;if(reload){reload=false;void poll()}}
    }
    refreshChat.current=poll
    void poll()
    document.addEventListener('visibilitychange',poll)
    const timer=setInterval(()=>{if(!running)void poll()},3500)
    return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',poll);refreshChat.current=()=>{}}
  },[request])
  useEffect(()=>{
    if(request?.web&&checkedCode&&checkedCode!==chat.code){
      setCheckedCode('')
      toast(chat.code?'Код обновлён. Используйте новый код в чате.':'Код больше не действует. Запросите новый у специалиста.')
    }
  },[request,checkedCode,chat.code,toast])
  useEffect(()=>{const el=chatRef.current;if(el&&el.scrollHeight-el.scrollTop-el.clientHeight<180)el.scrollTop=el.scrollHeight},[chat.rows])
  useEffect(()=>{
    if(!chat.validUntil||!chat.code)return
    const timer=setTimeout(()=>{setChat(old=>({...old,code:undefined}));setCheckedCode('')},Math.max(0,Date.parse(chat.validUntil)-Date.now()))
    return()=>clearTimeout(timer)
  },[chat.code,chat.validUntil])
  const sendChat=async(r:SupportResetState,body:string)=>{if(!nonce.current||nonce.current.text!==body)nonce.current={text:body,id:crypto.randomUUID()};const c=await import('./cloud.ts');await c.supportResetChat(r.email,r.ticket,r.browser,'send',{text:body,nonce:nonce.current.id});nonce.current=null;setDraft('');refreshChat.current()}

  return <div className="stack support-reset">
    <div className="support-feature"><h2>Восстановление доступа</h2><p>Выберите удобный способ восстановления. Кодовое слово и защищённый чат поддержки — независимые варианты.</p><small>Оставьте эту вкладку открытой. Код появится в этом чате и будет действовать 5 минут.</small></div>
    <div className="auth-tabs az-reset-method"><button type="button" aria-pressed={method==='telegram'} disabled={busy} onClick={()=>{setMethod('telegram');setCheckedCode('')}}>Чат поддержки</button><button type="button" aria-pressed={method==='word'} disabled={busy} onClick={()=>{setMethod('word');setCheckedCode('')}}>Кодовое слово</button></div>
    {method==='word'?<form key="word" className="stack" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget),password=String(fd.get('password')),word=String(fd.get('word')||'').trim();if(password!==fd.get('repeat'))return toast('Пароли не совпадают.');void run(async()=>{
      const result=await (await import('./cloud.ts')).signIn(false,email.trim().toLowerCase(),password,garage,undefined,word)
      remember(null)
      const recovery=result.recovery
      delete result.recovery
      account(result,true)
      if(recovery)open({type:'recovery',code:recovery})
      else open(null)
      toast('Пароль изменён')
    })}}>
      <p>Если вы помните кодовое слово, восстановите доступ самостоятельно, без обращения в поддержку.</p>
      <Field title="Электронная почта"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={240} autoComplete="email" autoCapitalize="none" spellCheck={false}/></Field>
      <Field title="Кодовое слово аккаунта"><input name="word" type="password" autoComplete="off" required minLength={5} maxLength={128}/></Field>
      <Field title="Новый пароль"><input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></Field>
      <Field title="Повторите пароль"><input name="repeat" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></Field>
      <button className="btn primary full" disabled={busy}>Сохранить новый пароль</button>
    </form>:!request ? <form className="stack" onSubmit={e=>{e.preventDefault();void run(async()=>{
      const address=email.trim().toLowerCase(), browser=randomHex(32)
      const ticket=await (await import('./cloud.ts')).supportResetCreate(address,browser)
      const next:SupportResetState={email:address,ticket,browser,expires:Date.now()+24*60*60*1000,step:'verify',web:true}
      remember(next)
      await sendChat(next,draft.trim())
    })}}>
      <Field title="Электронная почта"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required maxLength={240} autoComplete="email" placeholder="name@example.com"/></Field>
      <Field title="Опишите проблему"><textarea onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!busy&&draft.trim())e.currentTarget.form?.requestSubmit()}}} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={900} required placeholder="Что случилось с доступом?" rows={3}/></Field><button className="btn primary full" disabled={busy||!draft.trim()}><Send size={18}/> Создать обращение</button>
    </form>:<>
      {request.web?<div className="az-recovery-chat"><div className="az-desk-thread-head"><div><strong>Официальная поддержка</strong><small>{chat.state==='accepted'?'Специалист на связи':chat.state==='closed'?'Завершено':chat.state==='rejected'?'Отклонено':'Ожидает специалиста'}</small></div><button type="button" className="text-button" disabled={busy} onClick={()=>refreshChat.current()}>Обновить</button></div><div className="az-desk-messages" ref={chatRef} aria-live="polite">{chat.rows.length?chat.rows.map(m=><div key={m.id} className={'az-desk-message '+m.direction}><small>{m.direction==='customer'?'Вы':<span className="az-verified-line">Поддержка <BadgeCheck size={15}/></span>}</small><p>{m.body}</p><time>{new Date(m.created_at).toLocaleString('ru-RU')}</time></div>):<small>Опишите проблему, чтобы специалист получил обращение.</small>}</div>{chat.code&&!checkedCode&&<div ref={codeBox} className="az-web-reset-code" role="region" aria-label="Код восстановления"><strong>Поддержка выдала код · {chat.validUntil?<RecoveryTimer until={chat.validUntil}/>:'на 5 минут'}</strong><code>{chat.code}</code><button type="button" className="btn primary" disabled={busy} onClick={()=>{const issued=chat.code;if(issued)void run(async()=>{await (await import('./cloud.ts')).supportResetCheck(request.email,request.ticket,request.browser,issued);setCheckedCode(issued);requestAnimationFrame(()=>document.querySelector('.az-new-pass')?.scrollIntoView({block:'center'}))})}}>Использовать код</button><button type="button" className="text-button" onClick={async()=>{try{await navigator.clipboard.writeText(chat.code||'');toast('Код скопирован')}catch{toast('Выделите код и скопируйте вручную')}}}>Копировать код</button></div>}{chatError&&<p role="alert" className="az-desk-error">{chatError}</p>}{!['closed','rejected'].includes(chat.state)&&<form className="az-web-compose" onSubmit={e=>{e.preventDefault();if(draft.trim())void run(()=>sendChat(request,draft.trim()))}}><textarea onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!busy&&draft.trim())e.currentTarget.form?.requestSubmit()}}} aria-label="Сообщение поддержке" value={draft} rows={2} maxLength={1200} onChange={e=>setDraft(e.target.value)} placeholder="Напишите сообщение…" required/><div className="az-web-compose-actions"><small>{draft.length}/1200</small><button className="btn primary" disabled={busy||!draft.trim()}><Send size={17}/> Отправить</button></div></form>}{chat.state==='closed'&&!chat.rating&&<form className="az-web-compose" onSubmit={e=>{e.preventDefault();void run(async()=>{const c=await import('./cloud.ts');await c.supportResetChat(request.email,request.ticket,request.browser,'rate',{rating});setChat(old=>({...old,rating:Number(rating)}))})}}><label>Оцените поддержку цифрой от 1 до 5</label><div className="az-rating-input"><input inputMode="numeric" maxLength={1} value={rating} onChange={e=>setRating(e.target.value.replace(/[^1-5]/g,''))} placeholder="1–5"/><button className="btn primary" disabled={!rating||busy}>Отправить</button></div></form>}<button type="button" className="text-button" onClick={()=>{setEmail(request.email);setDraft('');setChat({rows:[],state:'new'});nonce.current=null;remember(null)}}>Создать новый запрос</button></div>:<div className="card stack az-reset-status"><b>Обращение на восстановление</b><small>Оператор задаст вопросы в Telegram. После проверки он отправит одноразовый код на 5 минут.</small><button type="button" className="btn secondary full" disabled={busy} onClick={()=>{setEmail(request.email);remember(null)}}>Создать новое обращение на восстановление</button><a className="btn secondary full" href={telegram} target="_blank" rel="noopener noreferrer">Открыть диалог в Telegram</a><small>Если в боте несколько обращений, выберите нужное в разделе «Мои обращения».</small></div>}
      {!checkedCode?<form className="stack" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget),code=String(fd.get('code')||'').toLowerCase().replace(/[-\s]/g,'');void run(async()=>{
        if(request.expires<=Date.now()){remember(null);toast('Запрос истёк. Создайте новый.');return}
        const cloud=await import('./cloud.ts')
        await cloud.supportResetCheck(request.email,request.ticket,request.browser,code)
        setCheckedCode(code);toast('Код принят. Придумайте новый пароль.')
      })}}>
        <h3>Введите код от поддержки</h3>
        <Field title="Одноразовый код"><input name="code" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false} required maxLength={60} placeholder="Код от поддержки"/></Field>
        <small>Код выдаётся оператором после проверки личности. Кодовое слово в этом варианте не требуется.</small>
        <button className="btn primary full" disabled={busy}>Проверить код</button>
      </form>:<form className="stack az-new-pass" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget),password=String(fd.get('password'));if(password!==fd.get('repeat'))return toast('Пароли не совпадают.');void run(async()=>{
        if(request.expires<=Date.now()){remember(null);toast('Запрос истёк. Создайте новый.');return}
        const result=await (await import('./cloud.ts')).signIn(false,request.email,password,garage,checkedCode,undefined,undefined,undefined,undefined,{ticket:request.ticket,browser:request.browser})
        remember(null)
        const recovery=result.recovery
        delete result.recovery
        account(result,true)
        if(recovery)open({type:'recovery',code:recovery})
        else open(null)
        toast('Пароль изменён')
      })}}>
        <div className="az-reset-confirmed"><Check size={20}/> Код подтверждён</div>
        <h3>Создайте новый пароль</h3>
        <Field title="Новый пароль"><input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></Field>
        <Field title="Повторите пароль"><input name="repeat" type="password" autoComplete="new-password" required minLength={8} maxLength={128}/></Field>
        <button className="btn primary full" disabled={busy}>Сохранить новый пароль</button>
        <button type="button" className="text-button" onClick={()=>setCheckedCode('')}>Ввести другой код</button>
      </form>}
    </>}
    <small>Никогда не сообщайте пароль, кодовое слово или резервный код даже поддержке. Старый пароль восстановить невозможно.</small>
    {!user&&<button className="text-button" onClick={()=>open({type:'auth'})}>Вернуться ко входу</button>}
  </div>
}

export function RecoveryLink({resume}:{resume:()=>void}){
  const [state,show]=useState('')
  const [dismissed,dismiss]=useState('')
  useEffect(()=>{
    let live=true,running=false
    const check=async()=>{
      if(document.hidden||running)return
      const r=restoreSupportReset()
      if(!r?.web||document.querySelector('.support-reset')){show('');return}
      running=true
      try{
        const c=await import('./cloud.ts')
        const data=await c.supportResetChat<{code?:string;state:string}>(r.email,r.ticket,r.browser,'history')
        if(live&&restoreSupportReset()?.ticket===r.ticket&&!document.querySelector('.support-reset')){
          show(data.code?'Код готов · Открыть чат':['accepted','pending'].includes(data.state)?'Вернуться в чат восстановления':'')
        }
      }catch{if(live)show('')}finally{running=false}
    }
    void check()
    const timer=setInterval(check,8000)
    document.addEventListener('visibilitychange',check)
    return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',check)}
  },[])
  return state&&state!==dismissed?<aside className="az-recovery-link"><button onClick={resume}><KeyRound size={17}/>{state}</button><button aria-label="Скрыть" onClick={()=>dismiss(state)}>×</button></aside>:null
}
