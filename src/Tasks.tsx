import { type FormEvent } from 'react'
import { CalendarPlus, Check, Pencil } from './BrandIcons.tsx'
import { mileage, taskInfo, uid, type Task } from '../shared/model.ts'
import { calendar, fmt, money, showDate, useApp } from './context.ts'
import { Actions, Field, Notes, number, read } from './EntryForm.tsx'
import { left } from './components.tsx'

export function TaskForm({ task: t }: { task?: Task }) {
  const { car, change, open, toast, day } = useApp()
  const remaining = car.tasks.filter((i) => i.id !== t?.id)
  const current = mileage(car)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fd = new FormData(event.currentTarget)
    const dueKm = number(fd, 'dueKm'),
      dueDate = read(fd, 'dueDate') || undefined
    if (dueKm == null && !dueDate) return toast('Укажите срок по дате или пробегу.')
    const intervalKm = number(fd, 'intervalKm'),
      intervalMonths = number(fd, 'intervalMonths')
    const task: Task = {
      id: t?.id ?? uid(),
      title: read(fd, 'title'),
      dueKm,
      dueDate,
      intervalKm,
      intervalMonths,
      startDate: t?.startDate ?? day,
      startKm: t?.startKm ?? (intervalKm && dueKm ? Math.max(0, dueKm - intervalKm) : current),
      budget: number(fd, 'budget') ?? 0,
      note: read(fd, 'note'),
    }
    void change({ ...car, tasks: [task, ...remaining] }, 'Напоминание сохранено')
  }
  function remove() {
    open({
      type: 'confirm',
      title: 'Удалить напоминание?',
      description: 'Работа «' + t!.title + '» исчезнет из плана обслуживания.',
      action: () => change({ ...car, tasks: remaining }, 'Напоминание удалено'),
    })
  }
  return (
    <form onSubmit={submit}>
      <div className="form-grid">
        <Field title="Что запланировать" wide>
          <input
            name="title"
            maxLength={90}
            list="tasks"
            defaultValue={t?.title}
            placeholder="Замена масла, ОСАГО…"
            required
          />
        </Field>
        <datalist id="tasks">
          {[
            'Замена масла и фильтра',
            'Замена воздушного фильтра',
            'Замена тормозных колодок',
            'Сезонный шиномонтаж',
            'Проверка аккумулятора',
            'Продление ОСАГО',
            'Техосмотр',
          ].map((v) => (
            <option value={v} key={v} />
          ))}
        </datalist>
        <Field title="Пробег для выполнения, км">
          <input
            name="dueKm"
            type="number"
            placeholder={fmt(current + 10000)}
            min={0}
            max={9999999}
            defaultValue={t?.dueKm}
          />
        </Field>
        <Field title="Выполнить до даты">
          <input
            name="dueDate"
            type="date"
            min="1900-01-01"
            max="2199-12-31"
            defaultValue={t?.dueDate}
          />
        </Field>
        <p className="hint wide">
          Текущий пробег: {fmt(current)} км. Укажите целевой пробег, дату или оба срока. Работа станет срочной при наступлении любого из условий.
        </p>
        <Field title="После выполнения повторять каждые, км">
          <input
            name="intervalKm"
            type="number"
            min={1}
            max={9999999}
            defaultValue={t?.intervalKm}
            placeholder="Без повтора"
          />
        </Field>
        <Field title="После выполнения повторять каждые, мес.">
          <input
            name="intervalMonths"
            type="number"
            min={1}
            max={240}
            defaultValue={t?.intervalMonths}
            placeholder="Без повтора"
          />
        </Field>
        <Field title="Плановая стоимость, ₽" wide>
          <input
            name="budget"
            type="number"
            min={0}
            max={99999999}
            step=".01"
            defaultValue={t?.budget || ''}
            placeholder="0"
          />
        </Field>
        <Notes value={t?.note} />
      </div>
      <Actions remove={t ? remove : undefined} label="Сохранить напоминание" />
    </form>
  )
}

export function TaskDetails({ task: t }: { task: Task }) {
  const { car, open, day } = useApp()
  const info = taskInfo(t, mileage(car), day)
  return (
    <>
      <p className={info.late ? 'red' : info.soon ? 'orange' : 'lime'}>{left({ ...info, task: t })}</p>
      <dl>
        {t.dueKm != null && (
          <div>
            <dt>Пробег</dt>
            <dd>{fmt(t.dueKm)} км</dd>
          </div>
        )}
        {t.dueDate && (
          <div>
            <dt>К дате</dt>
            <dd>{showDate(t.dueDate, true)}</dd>
          </div>
        )}
        <div>
          <dt>Интервал</dt>
          <dd>
            {[
              t.intervalKm ? fmt(t.intervalKm) + ' км' : null,
              t.intervalMonths ? t.intervalMonths + ' мес.' : null,
            ]
              .filter(Boolean)
              .join(' или ') || 'Однократно'}
          </dd>
        </div>
        {t.budget > 0 && (
          <div>
            <dt>Плановая стоимость</dt>
            <dd>{money(t.budget)}</dd>
          </div>
        )}
      </dl>
      {t.note && <p className="details">{t.note}</p>}
      <div className="stack">
        <button className="btn primary" onClick={() => open({ type: 'entry', task: t })}>
          <Check size={18} />
          Выполнено
        </button>
        <button className="btn secondary" onClick={() => open({ type: 'editTask', task: t })}>
          <Pencil size={17} />
          Изменить
        </button>
        {t.dueDate && (
          <button className="btn secondary" onClick={() => calendar(t, car)}>
            <CalendarPlus size={18} />
            Добавить в календарь
          </button>
        )}
      </div>
    </>
  )
}
