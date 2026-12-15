import { mediaRoot, pagesBuild } from './runtime.ts'
import { useEffect, useState, type FormEvent } from 'react'
import {
  Play,
  ChartSpline,
  ChevronRight,
  CarFront,
  FileDown,
  Download,
  Upload,
  LogOut,
  Crown,
  Trash2,
  RefreshCw,
} from 'lucide-react'
import { demoId, garageSchema, type Snapshot } from '../shared/model.ts'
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
  const [reset, setReset] = useState(false)
  const [email, setEmail] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const password = String(fd.get('password'))
    const address = email.trim().toLowerCase()
    const code = reset ? String(fd.get('code')).trim() : undefined
    if (reset && !code) return toast('Укажите резервный код.')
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
        ? await (await import('./cloud.ts')).signIn(register, address, password, initial, code)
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
        </div>
        <p className="hint">
          {register
            ? (garage.cars.some((c) => c.id !== demoId) ? 'Текущий гараж перенесётся в аккаунт. ' : '') +
              'Письмо с подтверждением не потребуется. ' +
              (pagesBuild ? 'После регистрации сохраните резервный код.' : 'Сохраните пароль.')
            : reset
              ? 'Прежний пароль и код перестанут действовать. Данные гаража сохранятся.'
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
  const { user, account, toast, open, garage, day, save, pro, run, watchIntro, busy } = useApp()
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
          <img src={mediaRoot + 'intro/about.webp'} alt="" width="368" height="184" />
          <small>0:45</small>
        </button>
      </section>
      <div className="section-list">
        <button className="row" onClick={() => open({ type: 'pro' })}>
          <Crown className="lime" size={20} />
          <b className="row-main">{pro ? 'Моя подписка PRO' : 'Перейти на PRO'}</b>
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
                if (data.cars.length > Math.max(1, garage.cars.length) && !pro)
                  return open({ type: 'pro' })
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
                    'Все автомобили, записи, напоминания и оставшиеся дни PRO будут потеряны. Это действие нельзя отменить.',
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
      <Creator />
    </>
  )
}

export function Pro() {
  const { user, pro, car, run, account, open, toast, busy } = useApp()
  function update(path: string) {
    void run(async () => {
      if (path === 'pay') {
        const { url } = await api<{ url: string }>('billing/pay', {})
        location.assign(url)
        return
      }
      const result = pagesBuild
        ? await (await import('./cloud.ts')).startTrial()
        : await api<Snapshot>('billing/' + path, {})
      account(result)
      open({ type: 'pro' })
      toast(
        path === 'trial'
          ? 'Пробный период начался'
          : result.user.proUntil !== user?.proUntil
            ? 'Подписка обновлена'
            : 'Новых платежей нет',
      )
    })
  }
  return (
    <>
      <div className="offer">
        <Crown size={28} />
        <h3>
          {pro
            ? 'Подписка действует до ' + new Date(user!.proUntil).toLocaleDateString('ru-RU')
            : !user?.trialUsed
              ? '14 дней бесплатно'
              : 'Пробный период завершён'}
        </h3>
        <p>
          {pro
            ? 'Доступны все возможности AutoZar1x.'
            : !user?.trialUsed
              ? 'Без карты и автоматических списаний.'
              : user?.price
                ? 'Продлите доступ к дополнительным возможностям.'
                : 'Ваши автомобили и записи остались в гараже.'}
        </p>
      </div>
      <div className="perks">
        <div>
          <CarFront />
          <div>
            <b>До 15 автомобилей</b>
            <small>Отдельный журнал и план ТО для каждого</small>
          </div>
        </div>
        <div>
          <ChartSpline />
          <div>
            <b>Прогноз на 30 дней</b>
            <small>Повседневные расходы и предстоящие работы</small>
          </div>
        </div>
        <div>
          <FileDown />
          <div>
            <b>Отчёт по автомобилю</b>
            <small>Выгрузка всего журнала в CSV для Excel</small>
          </div>
        </div>
      </div>
      <div className="stack">
        {!user ? (
          <button
            className="btn primary"
            onClick={() => open({ type: 'auth', register: true, thenPro: true })}
          >
            Создать аккаунт для PRO
          </button>
        ) : (
          <>
            {pro && car && (
              <button className="btn primary" onClick={() => open({ type: 'report' })}>
                Открыть прогноз и отчёт
              </button>
            )}
            {!user.trialUsed && !pro && (
              <button className="btn primary" disabled={busy} onClick={() => update('trial')}>
                Попробовать бесплатно
              </button>
            )}
            {user.price ? (
              <>
                <button className="btn secondary" disabled={busy} onClick={() => update('pay')}>
                  {pro ? 'Продлить' : 'Оплатить'} на 30 дней за {money(user.price)}
                </button>
                <p className="hint">Разовый платёж через ЮKassa. Автопродления нет.</p>
                <button className="text-button" onClick={() => update('check')} disabled={busy}>
                  <RefreshCw size={16} />
                  Проверить платёж
                </button>
              </>
            ) : (
              <small>Оплата пока не подключена. После окончания PRO записи сохранятся.</small>
            )}
          </>
        )}
        {!user && (
          <button className="text-button center" onClick={() => open({ type: 'auth', thenPro: true })}>
            Уже есть аккаунт? Войти
          </button>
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
