import { Support, Contacts } from './Support.tsx'
import { UsersRound, ScanLine, KeyRound } from 'lucide-react'
import { mediaRoot, pagesBuild } from './runtime.ts'
import { useEffect, useState, type FormEvent } from 'react'
import {
  Play,
  Check,
  TicketPercent,
  ChevronRight,
  ArrowRight,
  Download,
  Upload,
  LogOut,
  Crown,
  Trash2,
  RefreshCw,
} from 'lucide-react'
import { demoId, garageSchema, planLimits, planPrice, planFor, type Snapshot } from '../shared/model.ts'
import { type Forecast, forecast, journalCSV } from '../server/report.ts'
import { api, useApp, fmt, showDate, money, download } from './context.ts'
import { Creator, ProfileSummary } from './Driver.tsx'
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const password = String(fd.get('password'))
    const address = email.trim().toLowerCase()
    const word =
      pagesBuild && (register || (reset && byWord)) ? String(fd.get('word') || '').trim() : undefined
    const code = reset && !byWord ? String(fd.get('code')).trim() : undefined
    if (
      word !== undefined &&
      (word.length < 10 ||
        word.toLowerCase() === password.toLowerCase() ||
        word.toLowerCase() === address)
    )
      return toast('Придумайте отдельную кодовую фразу от 10 символов.')
    if (reset && !byWord && !code) return toast('Укажите резервный код.')
    if ((register || reset) && password !== fd.get('repeat'))
      return toast('Пароли не совпадают. Повторите пароль.')
    if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) return toast('Введите электронную почту.')
    void run(async () => {
      const cars = garage.cars.filter((c) => c.id !== demoId)
      const initial = {
        profile: garage.profile,
        cars,
        selected: cars.find((c) => c.id === garage.selected)?.id ?? cars[0]?.id ?? '',
      }
      const result = pagesBuild
        ? await (await import('./cloud.ts')).signIn(register, address, password, initial, code, word)
        : await api<Snapshot>(register ? 'register' : 'login', {
            email: address,
            password,
            name: garage.profile?.name || 'Водитель',
            garage: register ? initial : undefined,
          })
      if (register) localStorage.removeItem('autozar1x-guest-v1')
      const add = thenCar && !result.garage.cars.some((c) => c.id !== demoId)
      const needsCode = pagesBuild && (register || reset)
      const recovery = needsCode
        ? await (await import('./cloud.ts')).recoveryCode().catch(() => null)
        : null
      account(result)
      if (recovery) {
        open({ type: 'recovery', code: recovery, thenCar: add, thenPro })
        return
      }
      if (add) open({ type: 'car' })
      else if (thenPro) open({ type: 'pro' })
      else toast(register ? 'Аккаунт создан' : 'Вы вошли в аккаунт')
      if (needsCode) toast('Не удалось получить резервный код. Выпустите новый в профиле.')
    })
  }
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
                minLength={10}
                maxLength={128}
                placeholder="Секретная фраза от 10 символов"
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
        <Actions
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
    </>
  )
}

export function Recovery({
  code,
  thenCar,
  thenPro,
}: {
  code: string
  thenCar?: boolean
  thenPro?: boolean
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
        onClick={() => open(thenCar ? { type: 'car' } : thenPro ? { type: 'pro' } : null)}
      >
        {thenCar ? 'Перейти к автомобилю' : 'Готово'}
      </button>
    </>
  )
}
export function Profile() {
  const { user, account, toast, open, garage, day, save, plan, run, watchIntro, busy } = useApp()
  function logout(remove = false) {
    void run(async () => {
      if (pagesBuild) await (await import('./cloud.ts')).logout(remove)
      else await api(remove ? 'account' : 'logout', {}, remove ? 'DELETE' : 'POST')
      account(null)
      toast(remove ? 'Аккаунт удалён' : 'Вы вышли из аккаунта')
    })
  }
  return (
    <>
      <ProfileSummary />
      {pagesBuild && user && (
        <button className="tool-row" onClick={() => open({ type: 'community' })}>
          <UsersRound />
          <span>
            <b>Профиль водителя и лента</b>
            <small>Публичный ID, автомобили и публикации</small>
          </span>
          <ChevronRight />
        </button>
      )}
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
      <section className="about-project" aria-labelledby="about-title">
        <button onClick={watchIntro} disabled={busy} aria-haspopup="dialog">
          <span className="about-play">
            <Play size={17} fill="currentColor" />
          </span>
          <span>
            <b id="about-title">О проекте</b>
            <span>Смотреть ещё раз</span>
          </span>
          <img src={mediaRoot + 'intro/studio.webp'} alt="" width="368" height="184" />
          <small>1:00</small>
        </button>
        <a
          className="hq"
          href={mediaRoot + 'intro/road-4k.mp4'}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Play size={14} />
          Открыть ролик в 4K · 60 кадров/с
        </a>
      </section>
      <div className="section-list">
        <button className="row" onClick={() => open({ type: 'pro' })}>
          <Crown className="lime" size={20} />
          <b className="row-main">{plan === 'Free' ? 'Тарифы и промокоды' : 'Моя подписка · ' + plan}</b>
          <ChevronRight size={17} />
        </button>
        <button
          className="row"
          onClick={() =>
            void run(async () => {
              const data =
                user && pagesBuild
                  ? await (await import('./cloud.ts')).backup(garage)
                  : JSON.stringify(garage)
              download(data, 'application/json', 'AutoZar1x-' + day + '.json')
              if (user && pagesBuild)
                toast('Копия зашифрована. Открыть её можно только в этом аккаунте.')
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
        {user && (
          <>
            {pagesBuild && (
              <button
                className="row"
                onClick={() =>
                  open({
                    type: 'confirm',
                    title: 'Выпустить новый код?',
                    description:
                      'Старый код восстановления перестанет действовать. Сохраните новый код в безопасном месте.',
                    positive: 'Выпустить',
                    action: () =>
                      run(async () =>
                        open({
                          type: 'recovery',
                          code: await (await import('./cloud.ts')).recoveryCode(),
                        }),
                      ),
                  })
                }
              >
                <RefreshCw size={20} />
                Новый резервный код
              </button>
            )}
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
      {pagesBuild && user && (
        <details className="phrase">
          <summary>
            <KeyRound size={18} /> Изменить кодовое слово
          </summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              const value = String(new FormData(form).get('phrase') || '')
              void run(async () => {
                await (await import('./cloud.ts')).setWord(value)
                form.reset()
                toast('Кодовое слово сохранено')
              })
            }}
          >
            <input
              aria-label="Новое кодовое слово"
              placeholder="Новая секретная фраза"
              autoComplete="off"
              name="phrase"
              type="password"
              minLength={10}
              maxLength={128}
              required
            />
            <button className="btn secondary" disabled={busy}>
              Сохранить фразу
            </button>
          </form>
        </details>
      )}
      <Support />
      <Creator />
      <small className="credits">
        <a
          href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept"
          target="_blank"
          rel="noreferrer"
        >
          Car Concept
        </a>{' '}
        · Eric Chadwick © 2024 Darmstadt Graphics Group GmbH ·{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        . Адаптация модели, свет и материалы AutoZar1x.
      </small>
    </>
  )
}

const benefits = {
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
export function Pro({ tier }: { tier?: 'Go' | 'Pro' }) {
  const { user, plan, pro, car, run, account, open, toast, busy } = useApp()
  const [selected, select] = useState(tier ?? (plan === 'Go' ? 'Go' : 'Pro'))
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
        const r = await (await import('./cloud.ts')).sbp('create', selected)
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
      const upgraded = result.user.proUntil > (user?.proUntil || 0)
      const gained = upgraded ? 'Pro' : 'Go'
      const valid = upgraded ? result.user.proUntil : result.user.goUntil
      toast(
        checked?.paid && checked.untilMs
          ? activated(checked.tier === 'go' ? 'Go' : 'Pro', checked.untilMs)
          : checked?.canceled
            ? 'Оплата отменена.'
            : checked
              ? 'Платёж пока не подтверждён.'
              : op === 'redeem' || upgraded || result.user.goUntil > (user?.goUntil || 0)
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
            {plan} {until(pro ? user.proUntil : user.goUntil)}
          </strong>
          {pro && user.goUntil > user.proUntil && (
            <small>Затем Go {until(user.goUntil)} · Дни Go сохранены</small>
          )}
        </div>
      )}
      <div className="plan-options" role="group" aria-label="Сравнить тарифы">
        {(['Go', 'Pro'] as const).map((t) => (
          <button
            className={'plan-choice ' + t.toLowerCase() + '-plan'}
            key={t}
            aria-pressed={selected === t}
            onClick={() => select(t)}
          >
            <b>
              {t}
              {t === 'Pro' && <Crown size={16} />}
            </b>
            <span>
              {money(t === 'Pro' && user?.price ? user.price : planPrice[t])} <small>/ мес.</small>
            </span>
          </button>
        ))}
      </div>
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
              <button className="btn primary" disabled={busy} onClick={() => update('pay')}>
                {sbp.test ? 'Тест · ' : ''}Оплатить по СБП · {money(planPrice[selected])}
              </button>
            ) : user.price && selected === 'Pro' ? (
              <button className="btn primary" disabled={busy} onClick={() => update('pay')}>
                Оплатить на 30 дней за {money(user.price)}
              </button>
            ) : (
              <small>Оплата пока не подключена. Активировать подписку можно по промокоду.</small>
            )}
            <small>Разовый платёж за 30 дней без автопродления. ИНН 500124268460</small>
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
