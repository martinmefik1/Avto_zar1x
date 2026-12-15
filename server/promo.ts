import { createHash, randomBytes } from 'node:crypto'
import { DAY, db, Problem, userById } from './database.ts'

function hash(raw: string) {
  return createHash('sha256').update(raw.toUpperCase().replace(/[-\s]/g, '')).digest('hex')
}

// Owner-only CLI helper. No API for creating promotions.
export function issue(tier: string, days: number, uses: number, expires = Date.now() + 90 * DAY) {
  if (
    !['Go', 'Pro'].includes(tier) ||
    !Number.isInteger(uses) ||
    uses < 1 ||
    uses > 100000 ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365 ||
    !Number.isSafeInteger(expires) ||
    expires <= Date.now()
  )
    throw Error('Укажите Go или Pro, 1–365 дней и 1–100000 активаций.')
  const raw = randomBytes(12).toString('hex').toUpperCase()
  db.prepare('INSERT INTO promotions(hash,tier,days,expires,remaining) VALUES(?,?,?,?,?)').run(
    hash(raw),
    tier,
    days,
    expires,
    uses,
  )
  return raw.match(/.{6}/g)!.join('-')
}
export function redeem(userId: number, code: string) {
  const key = hash(code)
  db.exec('BEGIN IMMEDIATE')
  try {
    const now = Date.now()
    const user = userById(userId)
    const promo = db
      .prepare(
        'UPDATE promotions SET remaining=remaining-1 WHERE hash=? AND remaining>0 AND expires>? RETURNING tier,days',
      )
      .get(key, now)
    if (
      !user ||
      !promo ||
      !db.prepare('INSERT OR IGNORE INTO redemptions(hash,user_id) VALUES(?,?)').run(key, userId).changes
    )
      throw new Problem(400, 'Промокод недействителен, истёк или уже использован.')
    let go = user.go_until,
      pro = user.pro_until
    const days = Number(promo.days) * DAY
    if (promo.tier === 'Go') go = Math.max(pro, go, now) + days
    else {
      if (go > now) go += days
      pro = Math.max(pro, now) + days
    }
    db.prepare('UPDATE users SET pro_until=?,go_until=? WHERE id=?').run(pro, go, userId)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
