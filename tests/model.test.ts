import test from 'node:test'
import assert from 'node:assert/strict'
import {
  garageSchema,
  tanks,
  average,
  distance,
  shift,
  schedule,
  complete,
  orderedMileage,
  taskInfo,
  total,
  type Entry,
} from '../shared/model.ts'
import { example } from '../src/demo.ts'
import { forecast, journalCSV } from '../server/report.ts'

const day = '2026-02-28'
const car = example(day).cars[0]
test('Демонстрационный гараж проходит валидацию, даты и показания согласованы', () => {
  const parsed = garageSchema.parse(example(day)).cars[0]
  assert.ok(orderedMileage(parsed.entries))
  const last = parsed.entries.filter((e) => e.date >= shift(day, -29))
  assert.equal(distance(last), 1240)
  assert.equal(total(last), 18450)
  assert.equal(orderedMileage([{ ...car.entries[0], date: '2020-01-01' }, car.entries[4]]), false)
})
test('Средний расход учитывает доливы и взвешивается по пройденному пути', () => {
  const fuel = (km: number, liters: number, full = true): Entry => ({
    ...car.entries[0],
    date: day,
    km,
    liters,
    full,
  })
  const entries = [
    fuel(2000, 33, false),
    fuel(1800, 35),
    fuel(1400, 12, false),
    fuel(1300, 33),
    fuel(1000, 21),
    fuel(900, 31, false),
  ]
  const result = tanks(entries)
  assert.equal(result.length, 2)
  assert.equal(result[1].liters, 47)
  assert.equal(average(result), 10)
  assert.equal(average(tanks(entries.slice(0, 3))), undefined)
})
test('Первый достигнутый срок срабатывает. Повтор учитывает конец месяца и фактический пробег', () => {
  const t = car.tasks[0]
  assert.ok(taskInfo(t, 85500, day).late)
  assert.ok(taskInfo(t, 1000, t.dueDate!).late)
  assert.equal(taskInfo(t, 80000, day).soon, false)
  assert.equal(schedule(car, day)[0].km, 1250)
  const e = { ...car.entries[0], kind: 'service' as const, km: 85000, date: '2024-02-29' }
  const updated = complete(car, t, e, true)
  assert.equal(updated.tasks.at(-1)?.dueDate, '2025-02-28')
  assert.equal(updated.tasks.at(-1)?.dueKm, 95000)
  assert.equal(updated.entries[0], e)
  assert.equal(complete(car, t, e, false).tasks.length, car.tasks.length - 1)
  assert.equal(shift('2024-01-31', 0, 1), '2024-02-29')
})
test('Прогноз не дублирует работы и корректно обрабатывает пустую историю', () => {
  assert.deepEqual(forecast({ ...car, tasks: [], entries: [] }, day), {
    tasks: [],
    km: null,
    daily: 0,
    sum: 0,
  })
  const t = { ...car.tasks[0], dueDate: shift(day, 5), dueKm: 84300 }
  const result = forecast({ ...car, tasks: [t] }, day)
  assert.equal(result.tasks.length, 1)
  assert.ok(result.tasks[0].when < t.dueDate)
  assert.equal(result.sum, result.daily + t.budget)
})
test('CSV сохраняет кириллицу и экранирует формулы и разделители', () => {
  const csv = journalCSV({
    ...car,
    entries: [{ ...car.entries[0], title: '=10+2', note: 'Детали; "фильтр"' }],
  })
  assert.ok(csv.includes("'=10+2"))
  assert.ok(csv.includes('Детали; ""фильтр""'))
})
