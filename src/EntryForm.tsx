import { useState, type FormEvent, type ReactNode } from 'react'
import { ChevronDown, Ellipsis, Trash2 } from './BrandIcons.tsx'
import {
  categories,
  complete,
  mileage,
  orderedMileage,
  type Kind,
  type Task,
  type Entry,
  uid,
} from '../shared/model.ts'
import { fmt, useApp } from './context.ts'
import { Scanner } from './Scanner.tsx'
import { icons } from './components.tsx'

export function Field({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  return (
    <label className={'field ' + (wide ? 'wide' : '')}>
      <span>{title}</span>
      {children}
    </label>
  )
}
export function Notes({
  value,
  hint = 'Детали, запчасти, рекомендации',
}: {
  value?: string
  hint?: string
}) {
  return (
    <Field title="Заметка" wide>
      <textarea name="note" placeholder={hint} rows={2} maxLength={2000} defaultValue={value} />
    </Field>
  )
}
export function Actions({
  remove,
  label = 'Сохранить',
  progress = 'Сохраняем…',
  disabled = false,
}: {
  remove?: () => void
  progress?: string
  label?: string
  disabled?: boolean
}) {
  const { busy } = useApp()
  return (
    <div className="form-actions">
      {remove && (
        <button
          type="button"
          aria-label="Удалить"
          title="Удалить"
          className="btn danger"
          disabled={busy}
          onClick={remove}
        >
          <Trash2 size={18} />
        </button>
      )}
      <button className="btn primary" type="submit" disabled={busy || disabled}>
        {busy ? progress : label}
      </button>
    </div>
  )
}
export const read = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim()
export const number = (fd: FormData, key: string) => (read(fd, key) ? Number(read(fd, key)) : undefined)

const quick: Kind[] = ['fuel', 'service', 'repair']
export function EntryForm({
  entry,
  kind,
  task,
  scan,
}: {
  scan?: boolean
  entry?: Entry
  kind?: Kind
  task?: Task
}) {
  const { car, change, open, toast, day } = useApp()
  const [type, set] = useState<Kind>(
    entry?.kind ??
      kind ??
      (task ? (/ОСАГО|страх|каско/i.test(task.title) ? 'insurance' : 'service') : 'fuel'),
  )
  const isFuel = type === 'fuel',
    isKm = type === 'mileage',
    isNote = type === 'note'
  const km = mileage(car)
  const [date, setDate] = useState(entry?.date ?? day)
  const [reading, setReading] = useState(
    entry?.km?.toString() ?? (!entry && !isKm && km ? String(km) : ''),
  )
  const [title, setTitle] = useState(entry?.title ?? task?.title ?? '')
  const [receipt, link] = useState(entry?.receipt)
  const [cost, setCost] = useState(String(entry?.cost || task?.budget || ''))
  const [liters, setLiters] = useState(String(entry?.liters || ''))
  const needsKm = isKm || isFuel || !!task?.intervalKm
  const remaining = car.entries.filter((i) => i.id !== entry?.id)
  const allowed = (Object.keys(categories) as Kind[]).filter(
    (k) => !task || ['repair', 'service', 'tires', 'insurance', 'other'].includes(k),
  )
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const odometer = number(fd, 'km')
    if (isKm && !entry && date === day && odometer! <= km && car.entries.length)
      return toast('Укажите пробег больше текущего или исправьте прошлую запись в журнале.')
    const data: Entry = {
      id: entry?.id ?? uid(),
      date,
      kind: type,
      title: isKm ? 'Обновление пробега' : title.trim() || categories[type],
      km: odometer,
      receipt: isKm || isNote ? undefined : receipt,
      cost: isNote || isKm ? 0 : Number(cost),
      place: read(fd, 'place'),
      note: read(fd, 'note'),
      important: fd.has('important'),
      liters: isFuel ? Number(liters) : undefined,
      full: isFuel ? fd.has('full') : undefined,
    }
    if (!orderedMileage([data, ...remaining]))
      return toast('Пробег не совпадает с датой. Сверьте показания с соседними записями в журнале.')
    if (data.full && remaining.some((i) => i.full && i.km === data.km))
      return toast('Полный бак с этим пробегом уже записан. Проверьте показания.')
    const next = task
      ? complete(car, task, data, fd.has('repeat'))
      : { ...car, entries: [data, ...remaining] }
    void change(next, task ? 'Работа отмечена в журнале' : isKm ? 'Пробег обновлён' : 'Запись сохранена')
  }
  function remove() {
    open({
      type: 'confirm',
      title: 'Удалить запись?',
      description:
        'Запись «' +
        entry!.title +
        '» исчезнет из журнала. Показатели пересчитаются. План ТО останется без изменений.',
      action: () => change({ ...car, entries: remaining }, 'Запись удалена'),
    })
  }
  return (
    <form onSubmit={submit}>
      {kind !== 'mileage' && !task && !entry ? (
        <div className="kind-grid">
          {quick.map((k) => {
            const Icon = icons[k]
            return (
              <button
                className={type === k ? 'active' : ''}
                key={k}
                type="button"
                onClick={() => set(k)}
              >
                <Icon size={20} />
                {categories[k]}
              </button>
            )
          })}
          <label className={!quick.includes(type) ? 'active' : ''}>
            <Ellipsis size={20} />
            <span>
              {quick.includes(type) ? 'Ещё' : categories[type]} <ChevronDown size={12} />
            </span>
            <select
              aria-label="Ещё категории"
              value={quick.includes(type) ? '' : type}
              onChange={(e) => set(e.target.value as Kind)}
            >
              <option value="" disabled>
                Категория
              </option>
              {allowed
                .filter((k) => !quick.includes(k))
                .map((k) => (
                  <option key={k} value={k}>
                    {categories[k]}
                  </option>
                ))}
            </select>
          </label>
        </div>
      ) : (
        kind !== 'mileage' && (
          <Field title="Категория" wide>
            <select value={type} onChange={(e) => set(e.target.value as Kind)}>
              {allowed.map((k) => (
                <option key={k} value={k}>
                  {categories[k]}
                </option>
              ))}
            </select>
          </Field>
        )
      )}
      {!isKm && !isNote && (
        <Scanner
          auto={scan}
          linked={receipt}
          exclude={entry?.id}
          clear={() => link(undefined)}
          apply={(r) => {
            if (r.date !== day && !entry && reading === String(km)) setReading('')
            setDate(r.date)
            setCost(String(r.cost))
            link(r.id)
            if (!isFuel && !title) setTitle(categories[type])
          }}
        />
      )}
      {isKm && <p className="hint">Сейчас на одометре {fmt(km)} км</p>}
      <div className="form-grid">
        {!isKm && (
          <Field title="Название" wide>
            <input
              name="title"
              placeholder={
                isFuel ? 'Заправка АИ-95' : type === 'service' ? 'Замена масла' : categories[type]
              }
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required={!isFuel}
            />
          </Field>
        )}
        <Field title="Дата">
          <input
            type="date"
            name="date"
            max={day}
            min="1900-01-01"
            value={date}
            required
            onChange={(e) => {
              setDate(e.target.value)
              if (!entry && reading === String(km) && e.target.value !== day) setReading('')
            }}
          />
        </Field>
        <Field title="Пробег, км">
          <input
            type="number"
            name="km"
            inputMode="numeric"
            placeholder={isKm ? 'Новый пробег' : fmt(km)}
            min={0}
            max={9999999}
            required={needsKm}
            value={reading}
            onChange={(e) => setReading(e.target.value)}
          />
        </Field>
        {!isNote && !isKm && (
          <Field title="Сумма, ₽" wide={!isFuel}>
            <input
              type="number"
              name="cost"
              inputMode="decimal"
              placeholder="0"
              step=".01"
              min={0}
              max={99999999}
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </Field>
        )}
        {isFuel && (
          <>
            <Field title="Топливо, л">
              <input
                type="number"
                name="liters"
                inputMode="decimal"
                placeholder="0,00"
                min=".01"
                step=".01"
                max="5000"
                required
                value={liters}
                onChange={(e) => setLiters(e.target.value)}
              />
            </Field>
            <div className="spread wide">
              <label className="check">
                <input name="full" type="checkbox" defaultChecked={entry?.full ?? true} />
                Полный бак
              </label>
              {Number(liters) > 0 && Number(cost) > 0 && <small>{fmt(+cost / +liters, 2)} ₽/л</small>}
            </div>
          </>
        )}
        {!isKm && !isNote && (
          <Field title={isFuel ? 'АЗС' : 'Место'} wide>
            <input
              name="place"
              placeholder={isFuel ? 'Название заправки' : 'Сервис или адрес'}
              maxLength={120}
              defaultValue={entry?.place}
            />
          </Field>
        )}
        <Notes value={entry?.note ?? task?.note} />
        {!isKm && (
          <label className="check wide">
            <input type="checkbox" name="important" defaultChecked={entry?.important} />
            Важная запись
          </label>
        )}
        {task && (task.intervalKm || task.intervalMonths) && (
          <label className="check wide">
            <input type="checkbox" name="repeat" defaultChecked />
            Запланировать следующую замену от этой даты и пробега
          </label>
        )}
      </div>
      <Actions
        remove={entry ? remove : undefined}
        label={
          task
            ? 'Отметить выполненным'
            : isKm
              ? 'Сохранить пробег'
              : entry
                ? 'Сохранить изменения'
                : 'Сохранить запись'
        }
      />
    </form>
  )
}
