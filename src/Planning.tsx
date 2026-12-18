import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpenCheck,
  ChevronRight,
  Download,
  Route,
  Wallet,
  TriangleAlert,
} from './BrandIcons.tsx'
import { demoId, shift } from '../shared/model.ts'
import { budgetSummary, fuelDefaults, serviceBook, tripPlan } from '../shared/planning.ts'
import { useApp, fmt, money, showDate, download } from './context.ts'
import { Actions, Field } from './EntryForm.tsx'
import { pagesBuild } from './runtime.ts'

export function BudgetCard() {
  const { plan, open, car, day } = useApp()
  const available = plan !== 'Free'
  const budget = available ? car.monthlyBudget : undefined
  const { spent, left, percent, perDay } = budgetSummary(car, day)
  return (
    <button
      className={'tool-row budget-card' + (budget && left < 0 ? ' over' : '')}
      onClick={() => open(available ? { type: 'budget' } : { type: 'pro', tier: 'Lite' })}
    >
      <Wallet size={21} />
      <span>
        <b>Бюджет на месяц {!available && <em>Лайт</em>}</b>
        {budget ? (
          <>
            <small>
              {money(spent)} из {money(budget)}
            </small>
            <span className="budget-bar">
              <i style={{ width: Math.min(100, percent) + '%' }} />
            </span>
            <small>
              {left < 0
                ? 'Перерасход ' + money(-left)
                : left === 0
                  ? 'Лимит исчерпан'
                  : (percent >= 80 ? 'Потрачено ' + percent + '% · ' : '') +
                    money(perDay) +
                    ' в день до конца месяца'}
            </small>
          </>
        ) : (
          <small>Задать лимит и отслеживать остаток</small>
        )}
      </span>
      <ChevronRight size={17} />
    </button>
  )
}
export function Budget() {
  const { car, day, change } = useApp()
  const [value, set] = useState(car.monthlyBudget?.toString() || '')
  const { spent, left, perDay, daysLeft } = budgetSummary(car, day, Number(value))
  const save = (limit?: number) =>
    change({ ...car, monthlyBudget: limit }, limit ? 'Бюджет сохранён' : 'Лимит снят')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save(Number(value))
      }}
    >
      <p>
        {car.name} · с 1 по {showDate(day)} потрачено {money(spent)}
      </p>
      <Field title="Лимит на месяц, ₽">
        <input
          type="number"
          step="0.01"
          value={value}
          onChange={(e) => set(e.target.value)}
          min="1"
          max="99999999"
          inputMode="decimal"
          placeholder="Например, 15 000"
          required
        />
      </Field>
      {Number(value) > 0 && (
        <div className="estimate">
          <small>{left < 0 ? 'Сверх бюджета' : 'До конца месяца'}</small>
          <strong className={left < 0 ? 'red' : 'lime'}>{money(Math.abs(left))}</strong>
          {left > 0 && (
            <small>
              В день можно тратить {money(perDay)} · осталось дней {daysLeft}
            </small>
          )}
        </div>
      )}
      <p className="hint">
        Лимит действует каждый календарный месяц для этого автомобиля. На экране расходов появится
        предупреждение при достижении 80%.
      </p>
      <Actions
        remove={
          car.monthlyBudget
            ? () => {
                void save()
              }
            : undefined
        }
      />
    </form>
  )
}

export function PlanningTools() {
  const { open, pro, car } = useApp()
  const demo = car.id === demoId
  return (
    <section className="planning-tools">
      <button className="tool-row card" onClick={() => open({ type: 'trip' })}>
        <Route />
        <span>
          <b>План поездки {!pro && <em>{demo ? 'Демо' : 'Pro'}</em>}</b>
          <small>Расходы на дорогу и сроки ТО</small>
        </span>
        <ArrowUpRight size={18} />
      </button>
      <button className="tool-row card" onClick={() => open({ type: 'book' })}>
        <BookOpenCheck />
        <span>
          <b>Сервисная книжка {!pro && <em>Pro</em>}</b>
          <small>История работ в PDF для покупателя</small>
        </span>
        <ArrowUpRight size={18} />
      </button>
    </section>
  )
}

export function Trip() {
  const { car, day, open } = useApp()
  const [defaults] = useState(() => fuelDefaults(car))
  const [distance, setDistance] = useState(car.id === demoId ? '1000' : '')
  const [both, back] = useState(true)
  const [price, setPrice] = useState(defaults.price?.toString() || '')
  const [rate, setRate] = useState(defaults.rate?.toString() || '')
  const [persons, setPeople] = useState('1')
  const [other, add] = useState('')
  const [end, setEnd] = useState(shift(day, 7))
  const km = Number(distance) * (both ? 2 : 1)
  const validRange = km > 0 && km <= 200000 && end >= day && end <= '2199-12-31'
  const validPrice =
    +rate > 0 &&
    +price > 0 &&
    +other >= 0 &&
    +persons >= 1 &&
    +persons <= 99 &&
    Number.isInteger(+persons) &&
    +price <= 100000 &&
    +rate <= 1000 &&
    +other <= 99999999
  const { due, endKm, serviceBudget, liters, cost, share } = tripPlan(car, day, {
    km,
    end,
    price: +price,
    rate: +rate,
    extras: +other,
    people: +persons,
  })
  return (
    <>
      <p>
        {car.name} · {day === end ? 'сегодня' : 'до ' + (end ? showDate(end, true) : 'выбранной даты')}
      </p>
      <div className="form-grid trip-fields">
        <Field title="В одну сторону, км">
          <input
            inputMode="decimal"
            type="number"
            min=".1"
            max="100000"
            value={distance}
            onChange={(e) => setDistance(e.target.value)}
            placeholder="1 000"
          />
        </Field>
        <Field title="Конец поездки">
          <input
            type="date"
            min={day}
            max="2199-12-31"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </Field>
        <label className="wide check">
          <input type="checkbox" checked={both} onChange={(e) => back(e.target.checked)} />
          Учитывать обратный путь
        </label>
        <Field title="Расход, л/100 км">
          <input
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="8,5"
          />
        </Field>
        <Field title="Цена, ₽/л">
          <input
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="60"
          />
        </Field>
        <Field title="Дороги и прочее, ₽">
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={other}
            min="0"
            onChange={(e) => add(e.target.value)}
            placeholder="0"
          />
        </Field>
        <Field title="На сколько человек">
          <input
            type="number"
            min="1"
            max="99"
            inputMode="numeric"
            value={persons}
            onChange={(e) => setPeople(e.target.value)}
          />
        </Field>
      </div>
      <p className="hint">
        {defaults.price || defaults.rate
          ? 'Доступные значения подставлены из заправок. Проверьте цену и расход.'
          : 'Укажите цену топлива и средний расход для расчёта.'}
      </p>
      {!validRange ? (
        <p className="hint">Укажите расстояние и дату окончания поездки не раньше сегодняшней.</p>
      ) : (
        <>
          <div className="estimate" aria-live="polite">
            <small>
              Путь {fmt(km, Number.isInteger(km) ? 0 : 1)} км · итоговый пробег{' '}
              {fmt(endKm, Number.isInteger(endKm) ? 0 : 1)} км
            </small>
            {validPrice ? (
              <>
                <strong className="lime">{money(cost)}</strong>
                <small>
                  Топливо {fmt(liters, 1)} л{+persons > 1 ? ' · с человека ' + money(share) : ''} · без
                  ТО
                </small>
              </>
            ) : (
              <small>Проверьте цену, расход, доплаты и число людей.</small>
            )}
          </div>
          {due.length ? (
            <>
              <h3 className="trip-warn">
                <TriangleAlert size={18} />
                Проверьте до выезда
              </h3>
              {due.map((s) => (
                <button
                  className="row"
                  key={s.task.id}
                  onClick={() => open({ type: 'task', task: s.task })}
                >
                  <span className="row-main">
                    <b>{s.task.title}</b>
                    <small>
                      {s.late
                        ? 'Срок уже наступил'
                        : [
                            s.km <= km ? 'Через ' + fmt(s.km) + ' км' : '',
                            s.task.dueDate && s.task.dueDate <= end
                              ? 'К ' + showDate(s.task.dueDate, true)
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
              {serviceBudget > 0 && (
                <p className="hint">Дополнительно на работы по плану — {money(serviceBudget)}.</p>
              )}
            </>
          ) : (
            <p className="hint">
              {car.tasks.length
                ? 'По вашему плану до конца поездки работ нет.'
                : 'Для проверки сроков добавьте напоминания в «Обслуживании».'}
            </p>
          )}
          <small>Расчёт по вашему пробегу и плану ТО. Он не оценивает исправность машины.</small>
        </>
      )}
    </>
  )
}

export function Book() {
  const { car, day, run, busy, open } = useApp()
  const [prices, set] = useState(false)
  const info = serviceBook(car, prices)
  return (
    <>
      <p>
        {car.name} · {fmt(info.km)} км
      </p>
      <p className="hint">
        В PDF войдут модель, год, пробег, даты и названия работ. Номер, VIN, профиль, адреса и заметки
        исключены. Перед отправкой проверьте названия на личные данные.
      </p>
      {info.work.length ? (
        <>
          <label className="check">
            <input type="checkbox" checked={prices} onChange={(e) => set(e.target.checked)} />
            Показывать стоимость работ
          </label>
          <div className="book-preview">
            {info.work.map((e, i) => (
              <div key={i}>
                <b>{e.title}</b>
                <small>
                  {showDate(e.date, true)}
                  {e.km != null ? ' · ' + fmt(e.km) + ' км' : ''}
                  {prices ? ' · ' + money(e.cost!) : ''}
                </small>
              </div>
            ))}
          </div>
          <button
            className="btn primary full"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                if (pagesBuild) await (await import('./cloud.ts')).requirePro()
                const { makeBook } = await import('./book.ts')
                const file = await makeBook(info, day)
                download(file, 'application/pdf', 'AutoZar1x-Service-' + day + '.pdf')
              })
            }
          >
            <Download size={18} />
            {busy ? 'Готовим PDF…' : 'Скачать PDF'}
          </button>
        </>
      ) : (
        <>
          <p>Добавьте первую запись о ТО, ремонте или шиномонтаже.</p>
          <button className="btn primary full" onClick={() => open({ type: 'entry', kind: 'service' })}>
            Записать работу
          </button>
        </>
      )}
    </>
  )
}
