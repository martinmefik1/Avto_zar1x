import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowRight, Bell, CarFront, Check, ChevronRight, Gauge, Pencil, Plus, X } from 'lucide-react'
import { average, conditions, demoId, mileage, recent, schedule, tanks } from '../shared/model.ts'
import { fmt, useApp, type Popup } from './context.ts'
import { EntryForm } from './EntryForm.tsx'
import { CarForm } from './CarForm.tsx'
import { TaskDetails, TaskForm } from './Tasks.tsx'
import { Empty, Row, TaskRow } from './components.tsx'
import { DriverForm } from './Driver.tsx'
import { Security, Privacy, Docs, SupportPage, Choices } from './Preferences.tsx'
import { Auth, Pro, Profile, Report, Recovery, Backups, SupportReset } from './Account.tsx'
import { Estimate } from './Estimate.tsx'
import { Help } from './Support.tsx'
import { Inbox } from './Inbox.tsx'
import { Budget, Book, Trip } from './Planning.tsx'

function content(m: Popup): [string, ReactNode] {
  switch (m.type) {
    case 'security':
      return ['Безопасность', <Security />]
    case 'devices':
      return ['Устройства и входы', <Security devices />]
    case 'privacy':
      return ['Конфиденциальность', <Privacy />]
    case 'support':
      return ['Поддержка', <SupportPage />]
    case 'supportReset':
      return ['Сброс пароля', <SupportReset />]
    case 'language':
      return ['Язык', <Choices language />]
    case 'appearance':
      return ['Оформление', <Choices />]
    case 'backup':
      return ['Данные и резервные копии', <Backups />]
    case 'legal':
      return ['Документы и cookie', <Docs />]
    case 'estimate':
      return ['Проверка сметы', <Estimate />]
    case 'community':
      return ['Сообщество', null]
    case 'car':
      return [m.vehicle ? 'Изменить автомобиль' : 'Новый автомобиль', <CarForm vehicle={m.vehicle} />]
    case 'entry':
      return [
        m.task
          ? 'Завершить работу'
          : m.entry
            ? 'Изменить запись'
            : m.kind === 'mileage'
              ? 'Обновить пробег'
              : m.kind === 'fuel'
                ? 'Заправка'
                : 'Новая запись',
        <EntryForm {...m} />,
      ]
    case 'editTask':
      return [m.task ? 'Изменить напоминание' : 'Новое напоминание', <TaskForm task={m.task} />]
    case 'task':
      return [m.task.title, <TaskDetails task={m.task} />]
    case 'recovery':
      return ['Резервный код', <Recovery code={m.code} thenCar={m.thenCar} thenPro={m.thenPro} thenProfile={m.thenProfile} />]
    case 'auth':
      return [
        m.thenCar ? 'Личный гараж' : 'Аккаунт AutoZar1x',
        <Auth register={!!m.register} thenPro={m.thenPro} thenCar={m.thenCar} />,
      ]
    case 'editProfile':
      return [m.editing ? 'Изменить профиль' : 'Создать профиль', <DriverForm />]
    case 'demo':
      return ['Демо-автомобиль', <DemoInfo />]
    case 'profile':
      return ['Профиль', <Profile />]
    case 'pro':
      return ['Тарифы и промокоды', <Pro tier={m.tier} />]
    case 'budget':
      return ['Бюджет на месяц', <Budget />]
    case 'trip':
      return ['План поездки', <Trip />]
    case 'book':
      return ['Сервисная книжка', <Book />]
    case 'report':
      return ['Прогноз и отчёт', <Report />]
    case 'confirm':
      return [m.title, <Confirmation data={m} />]
    case 'odometer':
      return ['Пробег', <Readings />]
    case 'fuel':
      return ['Расход топлива', <Readings fuel />]
    case 'selector':
      return ['Выбор автомобиля', <Selector />]
    case 'health':
      return ['Состояние автомобиля', <Notifications health />]
    case 'bell':
      return ['Уведомления', <Notifications />]
  }
}
function Confirmation({ data }: { data: Extract<Popup, { type: 'confirm' }> }) {
  const { back, busy } = useApp()
  return (
    <>
      <p>{data.description}</p>
      <div className="form-actions">
        <button onClick={back} className="btn secondary">
          Отмена
        </button>
        <button
          className={'btn ' + (data.positive ? 'primary' : 'danger')}
          disabled={busy}
          onClick={data.action}
        >
          {data.positive || 'Удалить'}
        </button>
      </div>
    </>
  )
}
export function Modal({ popup, message }: { popup: Popup; message: string }) {
  const { back, busy, pro, plan, car } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  const guard =
    popup.type === 'budget' && plan === 'Free'
      ? 'Lite'
      : !pro &&
          (popup.type === 'estimate' ||
            popup.type === 'book' ||
            popup.type === 'report' ||
            (popup.type === 'trip' && car?.id !== demoId))
        ? 'Pro'
        : undefined
  const [title, body] = content(guard ? { type: 'pro', tier: guard } : popup)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.focus({ preventScroll: true })
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault()
        back()
      }}
      onClick={(e) => {
        if (e.target === ref.current) back()
      }}
    >
      <div className="dialog-inner">
        <div className="panel-title dialog-title">
          <h2 id="modal-title">{title}</h2>
          <Help />
          <button className="close" onClick={back} aria-label="Закрыть" disabled={busy}>
            <X size={21} />
          </button>
        </div>
        {body}
        {message && (
          <div
            className={
              message === 'С возвращением!' || message === 'Добро пожаловать!'
                ? 'welcome-toast'
                : 'inline-toast'
            }
            role="alert"
          >
            {message}
          </div>
        )}
      </div>
    </dialog>
  )
}

function DemoInfo() {
  const { newCar } = useApp()
  return (
    <>
      <p>
        BMW 320i показывает, как работают журнал, расходы и напоминания. Все исходные данные этого
        автомобиля вымышлены.
      </p>
      <p>
        Добавьте свой автомобиль, чтобы начать с чистого журнала. Демо-записи будут удалены, ваш профиль
        сохранится.
      </p>
      <button className="btn primary full" onClick={newCar}>
        <Plus size={18} />
        Добавить свой автомобиль
      </button>
    </>
  )
}
function Selector() {
  const { garage, newCar, select } = useApp()
  return (
    <>
      <div className="section-list">
        {garage.cars.map((c) => (
          <button key={c.id} className="row" onClick={() => select(c.id)}>
            <span className="tile neutral">
              <CarFront />
            </span>
            <span className="row-main">
              <b>{c.name}</b>
              <small>
                {c.id === demoId ? 'Демо · ' : ''}
                {c.plate} · {fmt(mileage(c))} км
              </small>
            </span>
            {garage.selected === c.id ? <Check className="lime" /> : <ChevronRight />}
          </button>
        ))}
      </div>
      <button className="btn primary full" onClick={newCar}>
        <Plus size={18} />
        Добавить автомобиль
      </button>
    </>
  )
}
function Notifications({ health = false }: { health?: boolean }) {
  const { car, go, day, open } = useApp()
  if (!car)
    return (
      <>
        <Inbox />
        <Empty icon={Bell}>Добавьте автомобиль для уведомлений о ТО</Empty>
      </>
    )
  const items = schedule(car, day).filter((s) => s.soon)
  return (
    <>
      {!health && <Inbox />}
      <p>
        {car.name} · {car.id === demoId ? 'Демо · ' : ''}
        {fmt(mileage(car))} км
      </p>
      {(health || car.condition !== 'ok') && (
        <>
          <h3>{conditions[car.condition]}</h3>
          {car.details && <p className="details">{car.details}</p>}
          <p className="hint">
            Состояние указывает владелец. Сроки ТО рассчитываются по записям в журнале.
          </p>
          <button className="text-button" onClick={() => open({ type: 'car', vehicle: car })}>
            <Pencil size={16} />
            Изменить состояние
          </button>
        </>
      )}
      {items.length ? (
        <div className="section-list">
          <h3>Скоро или уже пора</h3>
          {items.map((s) => (
            <TaskRow key={s.task.id} s={s} expanded />
          ))}
        </div>
      ) : (
        <Empty icon={Bell}>Срочных напоминаний нет</Empty>
      )}
      {health && <button className="btn secondary full" onClick={() => go('service')}>
        План обслуживания
        <ArrowRight size={17} />
      </button>}
    </>
  )
}
function Readings({ fuel = false }: { fuel?: boolean }) {
  const { car, open, go } = useApp()
  const history = car.entries.filter((e) => (fuel ? e.kind === 'fuel' : e.km != null)).sort(recent)
  const spans = tanks(history),
    avg = average(spans)
  return (
    <>
      <h2>
        {fuel
          ? avg
            ? fmt(avg, 1) + ' л/100 км за всё время'
            : 'Пока мало данных'
          : fmt(mileage(car)) + ' км'}
      </h2>
      <p>
        {fuel
          ? 'Считаем литры между полными баками, включая промежуточные заправки. Для расчёта нужны два полных бака с разным пробегом.'
          : 'Текущее показание — максимальный пробег в журнале. Чтобы исправить ошибку, откройте нужную запись.'}
      </p>
      <button
        className="btn primary full"
        onClick={() => open({ type: 'entry', kind: fuel ? 'fuel' : 'mileage' })}
      >
        {fuel ? <Plus size={18} /> : <Gauge size={18} />}
        {fuel ? 'Добавить заправку' : 'Обновить пробег'}
      </button>
      <div className="section-list">
        {history.slice(0, 5).map((e) => (
          <Row e={e} key={e.id} />
        ))}
      </div>
      <button className="text-button" onClick={() => go('journal', fuel ? 'fuel' : undefined)}>
        В журнал <ArrowRight size={16} />
      </button>
    </>
  )
}
