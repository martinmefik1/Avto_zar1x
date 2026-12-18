import { CatalogPhoto } from './CarPicker.tsx'
import { mediaRoot } from './runtime.ts'
import { type ReactNode, useId } from 'react'
import {
  ArrowRight,
  CarFront,
  CircleParking,
  Disc3,
  Droplets,
  Fuel,
  Gauge,
  NotebookPen,
  ReceiptText,
  ShieldCheck,
  TriangleAlert,
  Wrench,
  Settings2,
  Wind,
  Droplet,
  CalendarClock,
  ChevronRight,
  Plus,
  Star,
  BatteryCharging,
} from './BrandIcons.tsx'
import {
  categories,
  conditions,
  demoId,
  mileage,
  schedule,
  type Car,
  type Kind,
  type Entry,
} from '../shared/model.ts'
import { fmt, useApp, days, money, relative, showDate, type Page } from './context.ts'

export const icons = {
  fuel: Fuel,
  wash: Droplets,
  tires: Disc3,
  service: Wrench,
  repair: Settings2,
  parking: CircleParking,
  insurance: ShieldCheck,
  fine: TriangleAlert,
  mileage: Gauge,
  note: NotebookPen,
  other: ReceiptText,
}
export const colors: Record<Kind, string> = {
  fuel: 'lime',
  wash: 'blue',
  tires: 'orange',
  service: 'violet',
  repair: 'orange',
  parking: 'blue',
  insurance: 'teal',
  fine: 'red',
  mileage: 'lime',
  note: 'violet',
  other: 'blue',
}
export function EntryIcon({ kind }: { kind: Kind }) {
  const Icon = icons[kind]
  return (
    <span className={'tile ' + colors[kind]}>
      <Icon size={21} />
    </span>
  )
}
export function Plate({ text }: { text: string }) {
  if (!text) return null
  const m = text
    .toUpperCase()
    .replaceAll(' ', '')
    .match(/^([A-ZА-Я])([0-9]{3})([A-ZА-Я]{2})([0-9]{2,3})$/)
  return (
    <span className="plate">
      {m ? (
        <>
          <span>
            {m[1]} <strong>{m[2]}</strong> {m[3]}
          </span>
          <span>
            {m[4]}
            <i />
          </span>
        </>
      ) : (
        text.toUpperCase()
      )}
    </span>
  )
}
export function CarImage({ car }: { car: Car }) {
  if (!car.photo && (car.catalogImage || car.baseImage))
    return (
      <div className="car-image plate-photo">
        <CatalogPhoto image={car.catalogImage} base={car.baseImage} alt={car.name} />
      </div>
    )
  const src = car.photo || mediaRoot + (car.id === demoId ? 'bmw.webp' : 'cover.webp')
  return <img src={src} alt={car.name} className={'car-image ' + (car.photo ? 'personal' : '')} />
}
export function Health({ car }: { car: Car }) {
  const { day, open } = useApp()
  const urgent = schedule(car, day).some((t) => t.late)
  const bad = car.condition !== 'ok' || urgent
  return (
    <button className={'status ' + (bad ? 'orange' : 'green')} onClick={() => open({ type: 'health' })}>
      <i />
      {urgent && car.condition === 'ok' ? 'Пора на ТО' : conditions[car.condition]}
    </button>
  )
}
export function Empty({
  children,
  icon: Icon = CalendarClock,
}: {
  children: ReactNode
  icon?: typeof CarFront
}) {
  return (
    <div className="empty">
      <Icon />
      <div>{children}</div>
    </div>
  )
}
export function Row({ e, expanded = false }: { e: Entry; expanded?: boolean }) {
  const { day, open } = useApp()
  return (
    <button className="row entry" onClick={() => open({ type: 'entry', entry: e })}>
      <EntryIcon kind={e.kind} />
      <span className="row-main">
        <b>
          {e.title}
          {e.important && (
            <Star size={14} className="orange" fill="currentColor" aria-label="Важная запись" />
          )}
        </b>
        <small>
          {[
            relative(e.date, day),
            e.km != null ? fmt(e.km) + ' км' : null,
            e.liters ? fmt(e.liters, 2).replace(/,00$/, '') + ' л' : null,
            expanded && e.place,
          ]
            .filter(Boolean)
            .join('  ·  ')}
        </small>
        {expanded && e.note && <span className="excerpt">{e.note}</span>}
      </span>
      {e.cost > 0 ? (
        <strong className="price">{money(e.cost)}</strong>
      ) : (
        <small>{categories[e.kind]}</small>
      )}
      {expanded && <ChevronRight size={17} className="muted" />}
    </button>
  )
}
export function iconForTask(title: string) {
  if (/масл|жидкост/i.test(title)) return Droplet
  if (/тормоз|кол[её]с|шин/i.test(title)) return Disc3
  if (/фильтр|вентил/i.test(title)) return Wind
  if (/каско|осаго|страх/i.test(title)) return ShieldCheck
  if (/аккумулятор/i.test(title)) return BatteryCharging
  return Wrench
}
export function left(s: ReturnType<typeof schedule>[number]) {
  const n = s.byKm ? s.km : s.days
  const value = s.byKm ? fmt(Math.abs(n)) + ' км' : days(Math.abs(n))
  return n === 0 ? 'Сейчас' : n < 0 ? 'Просрочено на ' + value : 'Через ' + value
}
export function TaskRow({
  s,
  expanded = false,
}: {
  s: ReturnType<typeof schedule>[number]
  expanded?: boolean
}) {
  const { open } = useApp()
  const { task: t } = s
  const Icon = iconForTask(t.title)
  const deadline = [
    t.dueKm != null ? fmt(t.dueKm) + ' км' : null,
    t.dueDate ? showDate(t.dueDate, true) : null,
  ]
    .filter(Boolean)
    .join(' или ')
  return (
    <button
      className={'row task ' + (s.late ? 'red' : s.soon ? 'orange' : 'lime')}
      onClick={() => open({ type: 'task', task: t })}
    >
      <span className="tile neutral">
        <Icon size={22} />
      </span>
      <span className="row-main">
        <span className="task-head">
          <b>{t.title}</b>
          <span>{left(s)}</span>
        </span>
        <span className="track">
          <span style={{ width: s.progress * 100 + '%' }} />
        </span>
        {expanded && (
          <small>
            {deadline}
            {t.budget ? '  ·  ' + money(t.budget) : ''}
          </small>
        )}
      </span>
      {expanded && <ChevronRight size={17} className="muted" />}
    </button>
  )
}
export function PanelTitle({
  title,
  page,
  children,
}: {
  title: string
  page?: Page
  children?: ReactNode
}) {
  const { go } = useApp()
  return (
    <div className="panel-title">
      <h2>{title}</h2>
      {page && (
        <button className="text-button more" onClick={() => go(page)}>
          {page === 'journal' ? 'Весь журнал' : 'Все'}
          <ArrowRight size={16} />
        </button>
      )}
      {children}
    </div>
  )
}
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  const { car, open } = useApp()
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {car && title !== 'Гараж' && (
          <button className="text-button muted" onClick={() => open({ type: 'selector' })}>
            {car.name} · {car.id === demoId ? 'Демо · ' : ''}
            {fmt(mileage(car))} км <ChevronRight size={16} />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}
export function AddEntry() {
  const { open } = useApp()
  return (
    <button className="btn primary" onClick={() => open({ type: 'entry' })}>
      <Plus size={20} strokeWidth={2.5} />
      Добавить запись
    </button>
  )
}
export function Sparkline({ data, straight = false }: { data: number[]; straight?: boolean }) {
  const id = useId()
  if (data.length < 2) return null
  const max = Math.max(...data),
    min = Math.min(...data)
  const points = data.map((v, i) => [
    2 + (i * 120) / (data.length - 1),
    49 - ((v - min) / (max - min || 1)) * 41,
  ])
  let path = 'M' + points[0].join(',')
  // Cubic segments preserve data points, including local peaks.
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      prev = points[i - 2] || a,
      next = points[i + 1] || b
    if(straight){path+=' L'+b.join(',');continue}
    path +=
      ' C' +
      [
        a[0] + (b[0] - prev[0]) / 6,
        a[1] + (b[1] - prev[1]) / 6,
        b[0] - (next[0] - a[0]) / 6,
        b[1] - (next[1] - a[1]) / 6,
        ...b,
      ].join(',')
  }
  return (
    <svg viewBox="0 0 126 68" preserveAspectRatio="none" className="spark" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' L122,68 L2,68 Z'} fill={'url(#' + id + ')'} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
