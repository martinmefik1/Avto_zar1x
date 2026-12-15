import { mileage, recent, schedule, type Car } from './model.ts'

function words(value: string) {
  return new Set(
    value
      .toLowerCase()
      .replace(/ё/g, 'е')
      .split(/[^a-zа-я0-9]+/)
      .filter((w) => w.length > 1 && !/^(замен|работ|установ|провер|ремонт|сняти|новы)/.test(w))
      .map((w) => w.replace(/(ами|ями|ого|ой|ая|ые|ий|ов|ей|[аоыяиеу])$/, '')),
  )
}
export function comparable(a: string, b: string) {
  const x = words(a),
    y = words(b)
  if (!x.size || !y.size) return a.trim().toLowerCase() === b.trim().toLowerCase() && !!a.trim()
  const matches = [...x].filter((w) => y.has(w)).length
  return matches === Math.max(x.size, y.size)
}
export function compareEstimate(car: Car, day: string, lines: { title: string; price: number }[]) {
  const history = car.entries.filter((e) => ['service', 'repair', 'tires'].includes(e.kind)).sort(recent)
  const tasks = schedule(car, day)
  const rows = lines
    .filter((l) => l.title.trim() && l.price > 0 && Number.isFinite(l.price) && l.price <= 99999999)
    .map((line, i, all) => {
      const prior = history.find((e) => comparable(e.title, line.title))
      const task = tasks.find((t) => comparable(t.task.title, line.title))
      const duplicate = all.slice(0, i).some((other) => comparable(other.title, line.title))
      const distance = prior?.km != null ? mileage(car) - prior.km : null
      const difference = prior?.cost ? Math.round((line.price - prior.cost) * 100) / 100 : null
      const question = duplicate
        ? 'Эта работа указана дважды. Чем отличаются позиции?'
        : task && !task.soon
          ? 'До планового срока ещё есть запас. Что показала диагностика?'
          : difference && difference > 0
            ? 'Что изменилось в цене деталей и работ с прошлого раза?'
            : prior
              ? 'Что показал осмотр? Действует ли гарантия на прошлую работу?'
              : 'Какие запчасти и работы входят в сумму?'
      return { ...line, prior, task, duplicate, distance, difference, question }
    })
  return {
    rows,
    total: rows.reduce((s, r) => s + r.price, 0),
    check: rows
      .filter((r) => r.duplicate || (r.task && !r.task.soon) || (r.difference ?? 0) > 0)
      .reduce((s, r) => s + r.price, 0),
  }
}
