import { Tools } from './Estimate.tsx'
import { Assistant } from './Assistant.tsx'
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  Fuel,
  Gauge,
  NotebookText,
  Wallet,
  Camera,
  Info,
} from './BrandIcons.tsx'
import {
  average,
  demoId,
  mileageHistory,
  mileage,
  recent,
  schedule,
  shift,
  tanks,
  total,
} from '../shared/model.ts'
import { fmt, useApp } from './context.ts'
import {
  AddEntry,
  CarImage,
  Empty,
  Health,
  PanelTitle,
  Plate,
  Row,
  Sparkline,
  TaskRow,
} from './components.tsx'

export function Metrics() {
  const { car, day, go, open } = useApp()
  const e = car.entries
  const from = shift(day, -29),
    prev = shift(day, -59)
  const current = e.filter((i) => i.date >= from),
    before = e.filter((i) => i.date < from && i.date >= prev)
  const spent = total(current),
    prior = total(before)
  const all = tanks(e)
  const now = average(all.filter((t) => t.date >= from)),
    last = average(all.filter((t) => t.date >= prev && t.date < from))
  const rate = now ?? average(all)
  const delta = now != null && last != null ? Math.round((now - last) * 10) / 10 : null
  const change = prior ? Math.round(((spent - prior) * 100) / prior) : null
  const periods = Array.from({ length: 12 }, (_, i) => {
    const a = shift(day, -14 * (12 - i)),
      b = shift(a, 14)
    return { spent: total(e.filter((v) => v.date > a && v.date <= b)), date: b }
  }).filter((t) => e.some((v) => v.date <= t.date))
  const readings = mileageHistory(e, day)
  const windowReadings = readings.filter(r=>r.date>=from)
  const baseline = readings.filter(r=>r.date<from).at(-1)
  const lastReading = windowReadings.at(-1)
  const driven = lastReading && (baseline || windowReadings.length>1) ? Math.max(0,lastReading.km-(baseline||windowReadings[0]).km) : null
  return (
    <div className="metrics">
      <button className="metric card lime" onClick={() => open({ type: 'odometer' })}>
        <span className="metric-name">
          <Gauge />
          Пробег
        </span>
        <span className="metric-value">
          {fmt(mileage(car))} <em>км</em>
        </span>
        <span className="comparison">
          {driven!==null ? <><strong>+{fmt(driven)} км</strong> по замерам за период</> : 'Недостаточно замеров за 30 дней'}
        </span>
        <Sparkline data={readings.slice(-13).map(r=>r.km)} straight />
      </button>
      <button className="metric card blue" onClick={() => go('costs')}>
        <span className="metric-name">
          <Wallet />
          Расходы за 30 дней
        </span>
        <span
          className={
            spent >= 100000 || (!Number.isInteger(spent) && spent >= 1000)
              ? 'metric-value long'
              : 'metric-value'
          }
        >
          {fmt(spent, Number.isInteger(spent) ? 0 : 2)} <em>₽</em>
        </span>
        <span className="comparison">
          {change != null ? (
            <>
              <Diff value={change} label="%" /> к прошлым 30 дням
            </>
          ) : (
            <>Все расходы за период</>
          )}
        </span>
        <Sparkline data={periods.map((t) => t.spent)} />
      </button>
      <button className="metric card violet" onClick={() => open({ type: 'fuel' })}>
        <span className="metric-name">
          <Fuel />
          Средний расход
        </span>
        <span className="metric-value">
          {rate != null ? fmt(rate, 1) : '—'} <em>л/100 км</em>
        </span>
        <span className="comparison">
          {delta != null ? (
            <>
              <Diff value={delta} label=" л" /> к прошлым 30 дням
            </>
          ) : rate != null ? (
            now != null ? (
              'За 30 дней'
            ) : (
              'За всё время'
            )
          ) : (
            'Добавьте две заправки'
          )}
        </span>
        <Sparkline data={all.slice(-13).map((t) => t.rate)} />
      </button>
    </div>
  )
}
function Diff({ value, label }: { value: number; label: string }) {
  const Icon = value > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <strong className={value > 0 ? 'orange' : 'green'}>
      {value !== 0 && <Icon size={15} />}
      {fmt(Math.abs(value), Number.isInteger(value) ? 0 : 1)}
      {label}
    </strong>
  )
}
export function Overview() {
  const { car, open, day } = useApp()
  const tasks = schedule(car, day)
  const entries = car.entries.slice().sort(recent)
  return (
    <>
      <section className="hero">
        <CarImage car={car} />
        <div className="hero-body">
          <div className="car-status">
            {car.id === demoId && (
              <button
                className="demo-label"
                title="О демо-автомобиле"
                onClick={() => open({ type: 'demo' })}
              >
                <Info size={14} />
                Демо
              </button>
            )}
            <Health car={car} />
          </div>
          <h1>
            <button onClick={() => open({ type: 'selector' })}>
              {car.name}
              <ChevronDown />
            </button>
          </h1>
          <div className="specs">
            <span>
              {[car.year, car.engine, car.power ? car.power + ' л.с.' : null]
                .filter(Boolean)
                .join('   ·   ')}
            </span>
            <Plate text={car.plate} />
          </div>
          {(car.generation || car.color) && (
            <div className="car-meta">{[car.generation, car.color].filter(Boolean).join(' · ')}</div>
          )}
          <div className="actions">
            <AddEntry />
            <button className="btn glass" onClick={() => open({ type: 'entry', kind: 'mileage' })}>
              <Gauge size={19} />
              Обновить пробег
            </button>
          </div>
        </div>
        <button
          className="camera"
          title="Изменить фото и данные"
          aria-label="Изменить фото и данные"
          onClick={() => open({ type: 'car', vehicle: car })}
        >
          <Camera size={17} />
        </button>
      </section>
      <Metrics />
      <Tools />
      <div className="az-overview-more"><div className="lists">
        <section className="card panel">
          <PanelTitle title="Ближайшее ТО" page="service" />
          {tasks.slice(0, 3).map((s) => (
            <TaskRow key={s.task.id} s={s} />
          ))}
          {!tasks.length && (
            <Empty>
              Напоминаний пока нет
              <br />
              <button className="text-button" onClick={() => open({ type: 'editTask' })}>
                Запланировать ТО
              </button>
            </Empty>
          )}
        </section>
        <section className="card panel">
          <PanelTitle title="Последние записи" page="journal" />
          {entries.slice(0, 3).map((e) => (
            <Row e={e} key={e.id} />
          ))}
          {!entries.length && <Empty icon={NotebookText}>Здесь появятся записи из журнала</Empty>}
        </section>
      </div>
      <Assistant /></div>
    </>
  )
}
