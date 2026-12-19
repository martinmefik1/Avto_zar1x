import {Batch} from './Desktop.tsx'
import { Tools } from './Estimate.tsx'
import { useState } from 'react'
import { BudgetCard, PlanningTools } from './Planning.tsx'
import {
  CalendarClock,
  CarFront,
  Check,
  ChevronRight,
  Crown,
  FileDown,
  Plus,
  Search,
  Star,
  Pencil,
  NotebookText,
} from './BrandIcons.tsx'
import {
  type Kind,
  type Entry,
  categories,
  conditions,
  demoId,
  distance,
  mileage,
  recent,
  schedule,
  shift,
  total,
} from '../shared/model.ts'
import { fmt, money, useApp, relative } from './context.ts'
import {
  AddEntry,
  CarImage,
  Empty,
  EntryIcon,
  PageTitle,
  PanelTitle,
  Plate,
  Row,
  TaskRow,
  colors,
} from './components.tsx'

function FilteredList({ items }: { items: Entry[] }) {
  const [size, setSize] = useState(25)
  return (
    <>
      <Batch group={items[0]?.id+':'+items.length} size={3}>{items.slice(0, size).map((e) => (
        <Row e={e} key={e.id} expanded />
      ))}</Batch>
      {size < items.length && (
        <button className="btn secondary full" onClick={() => setSize(size + 25)}>
          Показать ещё
        </button>
      )}
      {!items.length && <Empty icon={NotebookText}>Записей не найдено</Empty>}
    </>
  )
}

export function Journal({ filter }: { filter?: Kind | 'important' }) {
  const { car, day } = useApp()
  const [q, query] = useState(''),
    [category, setCategory] = useState(filter === 'important' ? '' : filter || '')
  const [important, flag] = useState(filter === 'important')
  const [period, time] = useState(0)
  const [sort, order] = useState('recent')
  const list = car.entries.filter(
    (e) =>
      (!category || e.kind === category) &&
      (!important || e.important || e.cost >= 15000) &&
      (!period || e.date >= shift(day, 1 - period)) &&
      [e.title, e.place, e.note, categories[e.kind], e.date, e.km]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  )
  list.sort(
    sort === 'recent' ? recent : sort === 'cost' ? (a, b) => b.cost - a.cost : (a, b) => recent(b, a),
  )
  return (
    <>
      <PageTitle title="Журнал">
        <AddEntry />
      </PageTitle>
      <div className="toolbar">
        <label className="search">
          <Search size={19} />
          <input
            type="search"
            aria-label="Поиск"
            placeholder="Поиск по записям"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <select aria-label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Все категории</option>
          {Object.entries(categories).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
        <Period value={period} set={time} />
        <select aria-label="Сортировка" value={sort} onChange={(e) => order(e.target.value)}>
          <option value="recent">Сначала новые</option>
          <option value="cost">Сначала дорогие</option>
          <option value="old">Сначала старые</option>
        </select>
        <button
          aria-pressed={important}
          onClick={() => flag(!important)}
          className={'btn ' + (important ? 'primary' : 'secondary')}
        >
          <Star size={17} />
          Важные
        </button>
      </div>
      <section className="panel card">
        <PanelTitle title={'Записи · ' + list.length}>
          <strong>{money(total(list))}</strong>
        </PanelTitle>
        {important && <p className="hint">Отмеченные записи и расходы от 15 000 ₽</p>}
        <FilteredList items={list} />
      </section>
    </>
  )
}
function Period({ value, set }: { value: number; set: (n: number) => void }) {
  return (
    <select aria-label="Период" value={value} onChange={(e) => set(+e.target.value)}>
      <option value="30">За 30 дней</option>
      <option value="90">За 90 дней</option>
      <option value="365">За год</option>
      <option value="0">За всё время</option>
    </select>
  )
}

export function Costs() {
  const { day, car, open, pro } = useApp()
  const [period, time] = useState(30),
    [category, filter] = useState('')
  const periodItems = car.entries.filter((e) => !period || e.date >= shift(day, 1 - period))
  const data = periodItems.filter((e) => e.cost > 0).sort(recent)
  const sum = total(data),
    km = distance(periodItems)
  const groups = Array.from(new Set(data.map((e) => e.kind)))
    .map((kind) => ({ kind, cost: total(data.filter((e) => e.kind === kind)) }))
    .sort((a, b) => b.cost - a.cost)
  const rows = category ? data.filter((e) => e.kind === category) : data
  let angle = 0
  const chart = groups
    .map(({ kind, cost }) => {
      const pct = angle
      angle += (cost * 100) / sum
      return 'var(--' + colors[kind] + ') ' + pct + '% ' + angle + '%'
    })
    .join(',')
  return (
    <>
      <PageTitle title="Расходы">
        <div className="actions">
          <button className="btn secondary" onClick={() => open({ type: 'report' })}>
            {pro ? <FileDown size={18} /> : <Crown size={18} className="lime" />}Прогноз и отчёт
          </button>
          <AddEntry />
        </div>
      </PageTitle>
      <Tools focus="scan" />
      <div className="lists cost-layout">
        <section className="card panel">
          <PanelTitle title="По категориям">
            <Period
              value={period}
              set={(p) => {
                time(p)
                filter('')
              }}
            />
          </PanelTitle>
          <div
            className="donut"
            style={{ background: chart ? 'conic-gradient(' + chart + ')' : undefined }}
          >
            <div>
              <small>Всего</small>
              <strong>{money(sum)}</strong>
              <small>{km > 0 ? fmt(sum / km, 2) + ' ₽/км' : 'Нет данных о пути'}</small>
            </div>
          </div>
          {groups.map(({ kind, cost }) => (
            <button
              className={'row breakdown ' + (category === kind ? 'chosen' : '')}
              key={kind}
              onClick={() => filter(category === kind ? '' : kind)}
            >
              <EntryIcon kind={kind} />
              <b>{categories[kind]}</b>
              <small>{fmt((cost / sum) * 100)}%</small>
              <strong>{money(cost)}</strong>
              <ChevronRight size={16} />
            </button>
          ))}
          {!groups.length && <p className="hint">Добавьте первую запись с суммой расходов.</p>}
          <BudgetCard />
        </section>
        <section className="card panel">
          <PanelTitle title={category ? categories[category as Kind] : 'Все расходы'}>
            {category && (
              <button className="text-button" onClick={() => filter('')}>
                Показать все
              </button>
            )}
          </PanelTitle>
          <FilteredList items={rows} />
        </section>
      </div>
    </>
  )
}
export function Service() {
  const { car, day, open, go } = useApp()
  const items = schedule(car, day)
  const [taskFilter,setTaskFilter]=useState<'all'|'late'|'soon'|'later'>('all')
  const groups={late:items.filter(s=>s.late),soon:items.filter(s=>s.soon&&!s.late),later:items.filter(s=>!s.soon&&!s.late)}
  const visible=taskFilter==='all'?items:groups[taskFilter]
  const entries = car.entries
    .filter((e) => ['service', 'repair', 'tires', 'insurance'].includes(e.kind))
    .sort(recent)
  return (
    <>
      <PageTitle title="Обслуживание">
        <button className="btn primary" onClick={() => open({ type: 'editTask' })}>
          <Plus size={20} />
          Напоминание
        </button>
      </PageTitle>
      <div className="service-tools">
        <Tools focus="estimate" />
        <PlanningTools />
      </div>
      <div className="lists">
        <section className="panel card">
          <PanelTitle title="План обслуживания" />
          <div className="az-service-summary"><div><small>Текущий пробег</small><b>{fmt(mileage(car))} км</b></div><div><small>Бюджет работ по плану</small><b>{money(items.reduce((sum,s)=>sum+s.task.budget,0))}</b></div></div>
          <div className="az-service-tabs">{(['all','late','soon','later'] as const).map(k=><button key={k} aria-pressed={taskFilter===k} onClick={()=>setTaskFilter(k)}>{k==='all'?'Все':k==='late'?'Просрочено':k==='soon'?'Скоро':'Позже'} <b>{k==='all'?items.length:groups[k].length}</b></button>)}</div>
          <Batch group={taskFilter} size={2}>{visible.map((s) => (
            <TaskRow key={s.task.id} s={s} expanded />
          ))}</Batch>
          {!visible.length && <Empty>{items.length?'В этой категории работ нет':'Добавьте напоминание по дате или пробегу'}</Empty>}
          <p className="hint">
            <CalendarClock size={18} />
            Откройте работу, чтобы отметить её выполненной или добавить дату в календарь.
          </p>
        </section>
        <section className="panel card">
          <PanelTitle title="История работ" page="journal" />
          <FilteredList items={entries} />
          <button className="text-button" onClick={() => go('journal', 'important')}>
            <Star size={16} />
            Крупные расходы и важные записи
          </button>
        </section>
      </div>
    </>
  )
}
export function GaragePage() {
  const { garage, newCar, select, open, day } = useApp()
  return (
    <>
      <PageTitle title="Гараж">
        <button className="btn primary" onClick={newCar}>
          <Plus size={20} />
          Добавить авто
        </button>
      </PageTitle>
      <div className="garage-grid">
        <Batch size={2}>{garage.cars.map((c) => {
          const last = c.entries.slice().sort(recent)[0]
          return (
            <section className="card garage-car" key={c.id}>
              <div className="garage-photo">
                <CarImage car={c} />
                {c.id === demoId ? (
                  <button className="demo-label" onClick={() => open({ type: 'demo' })}>
                    Демо
                  </button>
                ) : (
                  c.id === garage.selected && (
                    <span className="status green">
                      <Check size={14} />
                      Выбран
                    </span>
                  )
                )}
              </div>
              <div className="garage-body">
                <div className="spread">
                  <h2>{c.name}</h2>
                  <Plate text={c.plate} />
                </div>
                <p>
                  {[c.year, c.engine, c.power ? c.power + ' л.с.' : null, c.fuel]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <dl>
                  {c.id === demoId && (
                    <div>
                      <dt>Режим</dt>
                      <dd>Демо-автомобиль</dd>
                    </div>
                  )}
                  {c.generation && (
                    <div>
                      <dt>Поколение</dt>
                      <dd>{c.generation}</dd>
                    </div>
                  )}
                  {c.color && (
                    <div>
                      <dt>Цвет кузова</dt>
                      <dd>{c.color}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Пробег</dt>
                    <dd>{fmt(mileage(c))} км</dd>
                  </div>
                  <div>
                    <dt>Состояние</dt>
                    <dd>{conditions[c.condition]}</dd>
                  </div>
                  {c.vin && (
                    <div>
                      <dt>VIN</dt>
                      <dd>{c.vin}</dd>
                    </div>
                  )}
                  {last && (
                    <div>
                      <dt>Последняя запись</dt>
                      <dd>{relative(last.date, day)}</dd>
                    </div>
                  )}
                </dl>
                {c.details && <p className="details">{c.details}</p>}
                <div className="actions">
                  <button className="btn secondary" onClick={() => open({ type: 'car', vehicle: c })}>
                    <Pencil size={17} />
                    Изменить
                  </button>
                  <button className="btn primary" onClick={() => select(c.id)}>
                    Открыть
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </section>
          )
        })}
        </Batch><button className="new-car card" onClick={newCar}>
          <CarFront size={44} />
          <h2>Добавить автомобиль</h2>
          <span>Начните вести свой бортжурнал</span>
        </button>
      </div>
    </>
  )
}
