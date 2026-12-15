import { planPrice } from '../shared/model.ts'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { DAY, db, Problem } from './database.ts'

const { YOOKASSA_SHOP_ID: shop, YOOKASSA_SECRET_KEY: secret, APP_URL: origin } = process.env
const rub = Number(process.env.PRO_PRICE_RUB || planPrice.Pro)
const configured =
  shop && secret && origin && /^https:\/\//.test(origin) && Number.isSafeInteger(rub) && rub > 0
export const price = configured ? rub : null
async function provider(path: string, payload?: object, key?: string) {
  if (!configured) throw new Problem(503, 'Оплата ещё не подключена.')
  const response = await fetch('https://api.yookassa.ru/v3/payments' + path, {
    method: payload ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + Buffer.from(shop + ':' + secret).toString('base64'),
      'Content-Type': 'application/json',
      ...(key ? { 'Idempotence-Key': key } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Problem(502, 'Не удалось связаться с ЮKassa. Попробуйте позднее.')
  return response.json()
}

export async function createPayment(userId: number) {
  if (!configured) throw new Problem(503, 'Оплата ещё не подключена.')
  const ref = randomUUID()
  const data = await provider(
    '',
    {
      amount: { value: rub.toFixed(2), currency: 'RUB' },
      capture: true,
      confirmation: { type: 'redirect', return_url: new URL('/?payment=return', origin).href },
      description: 'AutoZar1x PRO на 30 дней',
      metadata: { order: ref },
    },
    ref,
  )
  const { id, confirmation } = z
    .object({
      id: z.string(),
      confirmation: z.object({ confirmation_url: z.url({ protocol: /^https$/ }) }),
    })
    .parse(data)
  db.prepare('INSERT INTO payments (ref,user_id,provider_id,price,created) VALUES (?,?,?,?,?)').run(
    ref,
    userId,
    id,
    rub,
    Date.now(),
  )
  return { url: confirmation.confirmation_url }
}

export function applyVerifiedPayment(id: string, data: unknown) {
  const order = db.prepare('SELECT * FROM payments WHERE provider_id=? AND confirmed IS NULL').get(id)
  if (!order) return false
  const parsed = z
    .object({
      id: z.literal(id),
      status: z.literal('succeeded'),
      paid: z.literal(true),
      amount: z.object({ currency: z.literal('RUB'), value: z.literal(Number(order.price).toFixed(2)) }),
      metadata: z.object({ order: z.literal(String(order.ref)) }),
      test: z.boolean(),
    })
    .safeParse(data)
  if (!parsed.success || (parsed.data.test && process.env.YOOKASSA_ALLOW_TEST !== 'true')) return false
  const now = Date.now()
  db.exec('BEGIN IMMEDIATE')
  try {
    const update = db
      .prepare('UPDATE payments SET confirmed=? WHERE provider_id=? AND confirmed IS NULL')
      .run(now, id)
    if (update.changes)
      db.prepare(
        'UPDATE users SET go_until=CASE WHEN go_until>? THEN go_until+? ELSE go_until END, pro_until=max(pro_until,?)+?, trial_used=1 WHERE id=?',
      ).run(now, 30 * DAY, now, 30 * DAY, order.user_id)
    db.exec('COMMIT')
    return !!update.changes
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
// Browser redirects and webhook bodies are untrusted. Always read the payment from the provider.
export async function verifyPayment(id: string) {
  if (!db.prepare('SELECT 1 FROM payments WHERE provider_id=? AND confirmed IS NULL').get(id)) return
  applyVerifiedPayment(id, await provider('/' + encodeURIComponent(id)))
}
export async function checkPending(userId: number) {
  const rows = db
    .prepare(
      'SELECT provider_id FROM payments WHERE user_id=? AND confirmed IS NULL ORDER BY created DESC LIMIT 5',
    )
    .all(userId)
  await Promise.all(rows.map((r) => verifyPayment(String(r.provider_id))))
}
