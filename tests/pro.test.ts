import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fiscalQR } from '../shared/receipt.ts'
import { compareEstimate, comparable } from '../shared/estimate.ts'
import { example } from '../src/demo.ts'

test('QR чека проверяет дату, сумму и покупку. Идентификатор не зависит от порядка полей', async () => {
  const sample = 't=20260908T1240&s=2450.50&fn=0000000000000000&i=109&fp=12345678&n=1'
  const parse = (v: string) => fiscalQR(v, '2026-09-11')
  const result = await parse(sample)
  assert.equal(result.cost, 2450.5)
  assert.equal(result.date, '2026-09-08')
  assert.match(result.id, /^[a-f0-9]{64}$/)
  assert.deepEqual(result, await parse(sample.split('&').reverse().join('&')))
  for (const bad of [
    sample + '&s=500',
    sample.replace('0908', '0230'),
    sample.replace('0908', '0912'),
    sample.replace('n=1', 'n=2'),
    sample.replace('2450.50', '-12.5'),
    'https://example.org',
  ])
    await assert.rejects(parse(bad))
})
test('Смета различает детали, выводит разницу и исключает повторный подсчёт одной позиции', () => {
  assert.ok(comparable('Замена масла', 'Масло'))
  assert.ok(!comparable('Замена масла АКПП', 'Масло двигателя'))
  const car = example('2026-10-10').cars[0]
  car.entries = [
    {
      important: false,
      note: '',
      place: '',
      id: 'one',
      title: 'Замена масла',
      kind: 'service',
      km: 11000,
      cost: 3000,
      date: '2026-06-02',
    },
    {
      important: false,
      note: '',
      place: '',
      id: 'two',
      title: 'Пробег',
      kind: 'mileage',
      km: 13000,
      cost: 0,
      date: '2026-10-10',
    },
  ]
  const quote = compareEstimate(car, '2026-10-10', [
    { title: 'Масло', price: 4000 },
    { title: 'Замена масла', price: 5000 },
  ])
  assert.equal(quote.total, 9000)
  assert.equal(quote.check, 9000)
  assert.equal(quote.rows[0].distance, 2000)
  assert.equal(quote.rows[0].difference, 1000)
  assert.ok(quote.rows[1].duplicate)
})
