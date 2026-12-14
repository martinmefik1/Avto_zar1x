import { localOnly } from './runtime.ts'
import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowRight,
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
import { garageSchema, type Snapshot } from '../shared/model.ts'
import type { Forecast } from '../server/report.ts'
import { api, useApp, fmt, showDate, money, download } from './context.ts'
import { Creator, ProfileSummary } from './Driver.tsx'
import { Field, Actions, read } from './EntryForm.tsx'

export function Auth({ register, thenPro }: { register: boolean; thenPro?: boolean }) {
  const { account, open, toast, run, garage } = useApp()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    void run(async () => {
      const result = await api<Snapshot>(register ? 'register' : 'login', {
        name: read(fd, 'name'),
        email: read(fd, 'email'),
        password: fd.get('password'),
        garage: register
          ? garage.profile
            ? { ...garage, profile: { ...garage.profile, name: read(fd, 'name') } }
            : garage
          : undefined,
      })
      if (register) localStorage.removeItem('autozar1x-guest-v1')
      account(result)
      if (thenPro) open({ type: 'pro' })
      toast(register ? 'Аккаунт создан' : 'Вы вошли в аккаунт')
    })
  }
  return (
    <>
      <form onSubmit={submit} key={String(register)}>
        <div className="stack">
          {register && (
            <Field title="Имя">
              <input
                name="name"
                autoComplete="name"
                defaultValue={garage.profile?.name}
                required
                maxLength={48}
              />
            </Field>
          )}
          <Field title="Электронная почта">
            <input type="email" name="email" autoComplete="email" required maxLength={240} />
          </Field>
          <Field title="Пароль">
            <input
              name="password"
              placeholder="Не менее 8 символов"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
        </div>
        <p className="hint">
          {register
            ? 'Текущий гараж и записи перенесутся в ваш аккаунт. Сохраните пароль, восстановление по почте пока недоступно.'
            : 'Гостевой гараж останется в этом браузере и снова станет доступен после выхода.'}
        </p>
        <Actions label={register ? 'Создать аккаунт' : 'Войти'} />
      </form>
      <button
        className="text-button center"
        onClick={() => open({ type: 'auth', register: !register, thenPro })}
      >
        {register ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'}
        <ArrowRight size={16} />
      </button>
    </>
  )
}
export function Profile() {
  const { user, account, toast, open, garage, day, save, pro, run } = useApp()
  function logout(remove = false) {
    void run(async () => {
      await api(remove ? 'account' : 'logout', {}, remove ? 'DELETE' : 'POST')
      account(null)
      toast(remove ? 'Аккаунт удалён' : 'Вы вышли из аккаунта')
    })
  }
  return (
    <>
      <ProfileSummary />
      {!user && (
        <p className="hint">
          {localOnly
            ? 'Данные хранятся в этом браузере. Для переноса на другое устройство скачайте резервную копию.'
            : 'Создайте аккаунт, чтобы пользоваться гаражом на других устройствах.'}
        </p>
      )}
      {!localOnly && !user && (
        <div className="actions">
          <button className="btn primary" onClick={() => open({ type: 'auth', register: true })}>
            Создать аккаунт
          </button>
          <button className="btn secondary" onClick={() => open({ type: 'auth' })}>
            Войти
          </button>
        </div>
      )}
      <div className="section-list">
        <button className="row" onClick={() => open({ type: 'pro' })}>
          <Crown className="lime" size={20} />
          <b className="row-main">
            {localOnly ? 'О подписке PRO' : pro ? 'Моя подписка PRO' : 'Перейти на PRO'}
          </b>
          <ChevronRight size={17} />
        </button>
        <button
          className="row"
          onClick={() =>
            download(JSON.stringify(garage), 'application/json', 'AutoZar1x-' + day + '.json')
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
                if (file.size > 8_000_000) throw Error()
                const data = garageSchema.parse(JSON.parse(await file.text()))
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
                toast('Выберите корректную копию AutoZar1x в формате JSON до 8 МБ.')
              }
            }}
          />
        </label>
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
      const result = await api<Snapshot>('billing/' + path, {})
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
          {localOnly
            ? 'Возможности полной версии'
            : pro
              ? 'Подписка действует до ' + new Date(user!.proUntil).toLocaleDateString('ru-RU')
              : !user?.trialUsed
                ? '14 дней бесплатно'
                : 'Пробный период завершён'}
        </h3>
        <p>
          {localOnly
            ? 'На GitHub Pages гараж хранится в браузере. Для аккаунтов, синхронизации и подписки нужен сервер AutoZar1x.'
            : pro
              ? 'Доступны все возможности AutoZar1x.'
              : !user?.trialUsed
                ? 'Без карты и автоматических списаний.'
                : 'Продлите доступ к дополнительным возможностям.'}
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
        {localOnly ? (
          <button className="btn secondary" onClick={() => open(null)}>
            Вернуться
          </button>
        ) : !user ? (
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
        {!localOnly && !user && (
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
    api<Forecast>(url + '?date=' + day)
      .then(set)
      .catch((e) => fail(e.message))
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
      <a className="btn primary full" href={'./api/' + url + '/csv'} download>
        <Download size={18} />
        Выгрузить журнал в CSV
      </a>
    </>
  )
}
