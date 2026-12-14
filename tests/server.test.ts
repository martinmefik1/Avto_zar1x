import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { example } from '../src/demo.ts'

process.env.DATABASE_PATH = ':memory:'
process.env.PORT = '0'
process.env.YOOKASSA_SHOP_ID = ''
process.env.YOOKASSA_ALLOW_TEST = 'false'
const { server } = await import('../server/index.ts')
if (!server.listening) await once(server, 'listening')
const { db, DAY } = await import('../server/database.ts')
const { applyVerifiedPayment } = await import('../server/billing.ts')
const address = server.address()
if (!address || typeof address === 'string') throw Error('Тестовый сервер не запустился')
const prefix = 'http://127.0.0.1:' + address.port + '/api/'
after(() => {
  server.close()
  db.close()
})

function browser() {
  let cookie = ''
  return async (path: string, status: number, body?: object, method = body ? 'POST' : 'GET') => {
    const result = await fetch(prefix + path, {
      headers: { cookie, 'Content-Type': 'application/json', 'X-AutoZar1x': '1' },
      method,
      body: JSON.stringify(body),
    })
    assert.equal(result.status, status, path + ' — ' + result.status)
    const set = result.headers.get('set-cookie')
    if (set) {
      cookie = set.split(';')[0]
      if (path === 'register') assert.match(set, /HttpOnly/)
    }
    return result
  }
}
test('Права, отдельные аккаунты, конфликты версий, пробный период и выход', async () => {
  const alice = browser(),
    other = browser()
  const driver = { name: 'Анна', city: 'Владимир', drivingSince: 2019 }
  const garage = { ...example('2026-06-01'), profile: driver }
  const profile = { name: 'Анна', email: 'anna@example.org', password: 'Long-Test-Password-1', garage }
  const id = garage.selected
  const url = 'report/' + id
  const twoCars = { ...garage, cars: [...garage.cars, { ...garage.cars[0], id: 'second' }] }
  assert.equal(await (await alice('session', 200)).json(), null)
  const registered = await (await alice('register', 200, profile)).json()
  assert.deepEqual(registered.garage.profile, driver)
  await alice('register', 409, profile)
  await other('login', 401, { email: profile.email, password: 'Wrong321!' })
  await other('register', 200, {
    ...profile,
    email: 'other@example.org',
    garage: { cars: [], selected: '' },
  })
  await alice('garage', 403, { garage: twoCars, version: 1 }, 'PUT')
  await alice(url, 403)
  await alice('billing/pay', 503, {})
  await alice('billing/trial', 200, {})
  await alice('billing/trial', 409, {})
  await alice('garage', 200, { version: 1, garage: twoCars }, 'PUT')
  await alice('garage', 409, { version: 1, garage }, 'PUT')
  await alice(url, 200)
  await alice(url + '/csv', 200)
  await other('billing/trial', 200, {})
  await other(url, 404)
  await alice('logout', 200, {})
  await alice(url, 401)
  await alice('login', 200, { email: profile.email, password: profile.password })
  const state = await (await alice('session', 200)).json()
  assert.equal(state.garage.cars.length, 2)
  assert.deepEqual(state.garage.profile, driver)
  assert.equal((await (await other('session', 200)).json()).garage.profile, undefined)
  assert.equal(state.user.password, undefined)
  await alice('account', 200, {}, 'DELETE')
  await alice('login', 401, { email: profile.email, password: profile.password })
})
test('Сумма, статус, метаданные и повтор уведомления проверяются до продления PRO', () => {
  const { lastInsertRowid: id } = db
    .prepare("INSERT INTO users (email,name,salt,password,garage) VALUES ('test','a','s','p','{}')")
    .run()
  db.prepare(
    "INSERT INTO payments(ref,user_id,provider_id,price,created) VALUES('ref',?,'payment-1',299,1)",
  ).run(id)
  const data = {
    id: 'payment-1',
    amount: { currency: 'RUB', value: '299.00' },
    test: false,
    status: 'succeeded',
    paid: true,
    metadata: { order: 'ref' },
  }
  for (const patch of [
    { paid: false },
    { test: true },
    { status: 'pending' },
    { metadata: { order: 'x' } },
    { amount: { currency: 'RUB', value: '1.00' } },
  ]) {
    assert.equal(applyVerifiedPayment(data.id, { ...data, ...patch }), false)
  }
  const now = Date.now()
  assert.equal(applyVerifiedPayment(data.id, data), true)
  assert.equal(applyVerifiedPayment(data.id, data), false)
  const expires = Number(db.prepare('SELECT pro_until FROM users WHERE id=?').get(id)?.pro_until)
  assert.ok(expires >= now + 30 * DAY && expires <= Date.now() + 30 * DAY)
})
