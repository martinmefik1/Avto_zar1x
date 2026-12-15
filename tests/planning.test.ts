import { test } from 'node:test'
import assert from 'node:assert/strict'
import { example } from '../src/demo.ts'
import { budgetSummary, tripPlan, serviceBook, fuelDefaults } from '../shared/planning.ts'
import { planFor } from '../shared/model.ts'

test('Лимит учитывает только текущий месяц и остаток дней с сегодняшнего дня', () => {
  const car = example('2028-02-29').cars[0]
  car.entries = ['2028-01-31', '2028-02-01', '2028-02-28', '2028-02-29'].map((date, i) => ({
    ...car.entries[0],
    date,
    cost: [900, 420, 380, 215][i],
  }))
  car.monthlyBudget = 1000
  assert.deepEqual(budgetSummary(car, '2028-02-28'), {
    spent: 800,
    daysLeft: 2,
    left: 200,
    perDay: 100,
    percent: 80,
  })
  assert.deepEqual(budgetSummary(car, '2028-02-29'), {
    spent: 1015,
    daysLeft: 1,
    left: -15,
    perDay: 0,
    percent: 101,
  })
  assert.equal(budgetSummary(car, '2028-03-01').daysLeft, 31)
  assert.equal(budgetSummary(car, '2028-03-01').spent, 0)
})
test('Маршрут учитывает топливо, доплаты и нужные работы по дате или пробегу', () => {
  const day = '2026-06-01'
  const car = example(day).cars[0]
  assert.equal(fuelDefaults(car).price, 67.86)
  const input = { km: 2000, price: 60, rate: 8, people: 3, extras: 900, end: '2026-06-07' }
  const trip = tripPlan(car, day, input)
  assert.deepEqual(
    [trip.endKm, trip.liters, trip.cost, trip.share, trip.serviceBudget],
    [86250, 160, 10500, 3500, 9800],
  )
  assert.deepEqual(
    trip.due.map((s) => s.task.id),
    ['oil'],
  )
  assert.equal(tripPlan(car, day, { ...input, km: 1249 }).due.length, 0)
  assert.equal(tripPlan(car, day, { ...input, km: 1250 }).due.length, 1)
  assert.equal(tripPlan(car, day, { ...input, km: 15, end: car.tasks[0].dueDate! }).due.length, 1)
})
test('Сервисная книжка содержит только работы и разрешённые поля, цена по выбору', () => {
  const car = example('2026-06-01').cars[0]
  car.vin = 'private'
  const report = JSON.parse(JSON.stringify(serviceBook(car, false)))
  assert.deepEqual(Object.keys(report), ['name', 'year', 'km', 'work'])
  assert.equal(report.work.length, 5)
  for (const row of report.work) assert.deepEqual(Object.keys(row), ['date', 'title', 'km'])
  assert.equal(serviceBook(car, true).work[0].cost, 3400)
})
test('После Pro включается оставшийся срок Go, при истечении — свободный доступ', () => {
  const plan = { goUntil: 200, proUntil: 100 }
  assert.equal(planFor(plan, 99), 'Pro')
  assert.equal(planFor(plan, 100), 'Go')
  assert.equal(planFor(plan, 200), 'Free')
})
