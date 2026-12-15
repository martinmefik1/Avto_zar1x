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
test('Права, отдельные аккаунты, конфликты версий, отключение пробного периода и выход', async () => {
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
  const { issue } = await import('../server/promo.ts')
  await alice('billing/trial', 404, {})
  await alice('billing/redeem', 200, { promo: issue('Pro', 14, 1) })
  await alice('garage', 200, { version: 1, garage: twoCars }, 'PUT')
  await alice('garage', 409, { version: 1, garage }, 'PUT')
  await alice(url, 200)
  await alice(url + '/csv', 200)
  await other('billing/redeem', 200, { promo: issue('Pro', 14, 1) })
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

test('Промокоды одноразовые, Go открывает бюджет и второй автомобиль, Pro сохраняет дни Go', async () => {
  const { issue } = await import('../server/promo.ts')
  const go = issue('Go', 30, 1),
    pro = issue('Pro', 5, 1)
  const a = browser(),
    b = browser()
  const garage = example('2026-06-01')
  const user = { name: 'Михаил', password: 'Test-Driver-123', garage }
  const action = 'billing/redeem'
  await a(action, 401, { promo: go })
  await a('register', 200, { ...user, email: 'plans1@example.org' })
  await b('register', 200, { ...user, email: 'plans2@example.org' })
  const car = { ...garage.cars[0], monthlyBudget: 12500 }
  const withBudget = { ...garage, cars: [car] }
  await a('garage', 403, { garage: withBudget, version: 1 }, 'PUT')
  await a(action, 400, { promo: 'INVALID' })
  const first = (await (await a(action, 200, { promo: go.toLowerCase().replaceAll('-', ' ') })).json())
    .user
  assert.ok(first.goUntil > Date.now() + 29 * DAY)
  assert.equal(first.proUntil, 0)
  await a(action, 400, { promo: go })
  await b(action, 400, { promo: go })
  const two = { ...garage, cars: [car, { ...car, id: 'other' }] }
  const three = { ...garage, cars: [...two.cars, { ...car, id: 'third' }] }
  await a('garage', 200, { version: 1, garage: two }, 'PUT')
  await a('garage', 403, { version: 2, garage: three }, 'PUT')
  await a('report/' + car.id, 403)
  const next = (await (await a(action, 200, { promo: pro })).json()).user
  assert.equal(next.goUntil, first.goUntil + 5 * DAY)
  assert.ok(next.proUntil > Date.now() + 4 * DAY)
  await a('garage', 200, { version: 2, garage: three }, 'PUT')
  await a('report/' + car.id, 200)
  const shared = issue('Go', 1, 2)
  await a(action, 200, { promo: shared })
  await a(action, 400, { promo: shared })
  await b(action, 200, { promo: shared })
})
