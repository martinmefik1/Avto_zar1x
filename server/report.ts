import {
  categories,
  daysBetween,
  distance,
  mileage,
  recent,
  shift,
  total,
  type Car,
} from '../shared/model.ts'

export function forecast(car: Car, day: string) {
  const history = car.entries.filter((e) => e.date <= day && e.date >= shift(day, -89)).sort(recent)
  const samples = history.filter((e) => e.km != null)
  const duration = samples.length ? daysBetween(samples.at(-1)!.date, samples[0].date) : 0
  const speed = duration > 0 ? distance(samples) / duration : null
  const km = speed != null ? Math.round(speed * 30) : null
  const daily = Math.round(
    total(history.filter((e) => ['wash', 'parking', 'fuel'].includes(e.kind))) / 3,
  )
  const current = mileage(car)
  const tasks = car.tasks
    .flatMap((t) => {
      const dates: string[] = []
      if (t.dueDate) dates.push(t.dueDate)
      if (t.dueKm != null) {
        if (t.dueKm <= current) dates.push(day)
        else if (speed && t.dueKm - current <= speed * 30)
          dates.push(shift(day, Math.ceil((t.dueKm - current) / speed)))
      }
      const when = dates.sort()[0]
      if (!when || when > shift(day, 30)) return []
      return [{ id: t.id, title: t.title, when, budget: t.budget, late: when <= day }]
    })
    .sort((a, b) => a.when.localeCompare(b.when))
  const sum = Math.round((daily + tasks.reduce((a, t) => a + t.budget, 0)) * 100) / 100
  return { tasks, daily, km, sum }
}
export type Forecast = ReturnType<typeof forecast>

function escape(value: string | number | undefined) {
  let s = typeof value === 'number' ? String(value).replace('.', ',') : (value ?? '')
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s)) s = "'" + s
  return '"' + s.replaceAll('"', '""') + '"'
}
export function journalCSV(c: Car) {
  const headers = [
    'Дата',
    'Автомобиль',
    'Категория',
    'Название',
    'Пробег, км',
    'Сумма, ₽',
    'Литры',
    'Полный бак',
    'Место',
    'Примечание',
    'Важная запись',
  ]
  const rows = c.entries
    .slice()
    .sort(recent)
    .map((e) => [
      e.date,
      c.name,
      categories[e.kind],
      e.title,
      e.km,
      e.cost,
      e.liters,
      e.full ? 'Да' : '',
      e.place,
      e.note,
      e.important ? 'Да' : '',
    ])
  return '\uFEFF' + [headers, ...rows].map((r) => r.map(escape).join(';')).join('\r\n')
}
