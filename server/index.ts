import express, { type Request, type Response, type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { redeem } from './promo.ts'
import { garageSchema, localDate, planLimits, planFor, type Snapshot } from '../shared/model.ts'
import { createPayment, checkPending, price, verifyPayment } from './billing.ts'
import { db, DAY, Problem, userById, type User } from './database.ts'
import { journalCSV, forecast } from './report.ts'

const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT || 3000)
const app = express()
app.disable('x-powered-by')
if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS))
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-origin' },
    contentSecurityPolicy: dev
      ? false
      : {
          directives: {
            'upgrade-insecure-requests': null,
            'img-src': [
              "'self'",
              'data:',
              'https://s.auto.drom.ru',
              'https://cdcssl.ibsrv.net',
              'https://imgd.aeplcdn.com',
            ],
            'connect-src': ["'self'", 'https://dprtswpgpiooxwqolqvn.supabase.co'],
            'style-src': ["'self'", "'unsafe-inline'"],
            'script-src': ["'self'"],
          },
        },
    strictTransportSecurity: process.env.APP_URL?.startsWith('https://') ? undefined : false,
  }),
)
const api = express.Router()
app.use('/api', api)
function limit(max: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Слишком много запросов. Повторите через 15 минут.' },
  })
}
api.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  if (
    req.method !== 'GET' &&
    req.path !== '/billing/notify' &&
    (req.get('X-AutoZar1x') !== '1' || !req.is('application/json'))
  )
    return next(new Problem(403, 'Запрос заблокирован.'))
  next()
})
api.post('/billing/notify', limit(240), express.json({ limit: '32kb' }), async (req, res) => {
  const id = req.body?.object?.id
  if (price && typeof id === 'string' && req.body?.event === 'payment.succeeded') await verifyPayment(id)
  res.sendStatus(200)
})

function tokenHash(raw: string) {
  return createHash('sha256').update(raw).digest('hex')
}
function token(req: Request) {
  return tokenHash(req.headers.cookie?.match(/(?:^|;\s*)zarix=([0-9a-f]{64})(?:;|$)/)?.[1] ?? '')
}
function current(req: Request) {
  const session = db
    .prepare('SELECT user_id FROM sessions WHERE hash=? AND expires>?')
    .get(token(req), Date.now())
  return session ? userById(Number(session.user_id)) : undefined
}
function authenticated(req: Request) {
  const u = current(req)
  if (!u) throw new Problem(401, 'Сессия закончилась. Обновите страницу и войдите снова.')
  return u
}
function snapshot(user: User): Snapshot {
  const { name, email, trial_used, pro_until, garage, version } = user
  return {
    user: {
      name,
      email,
      trialUsed: Boolean(trial_used),
      proUntil: pro_until,
      goUntil: user.go_until,
      price,
    },
    garage: JSON.parse(garage),
    version,
  }
}
function respond(res: Response, id: number) {
  const user = userById(id)
  if (!user) throw new Problem(401, 'Войдите снова.')
  res.json(snapshot(user))
}
function hashPassword(value: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(value, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, result) =>
      err ? reject(err) : resolve(result),
    )
  })
}
function signIn(req: Request, res: Response, id: number) {
  const raw = randomBytes(32).toString('hex')
  db.prepare('DELETE FROM sessions WHERE expires<=? OR hash=?').run(Date.now(), token(req))
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(tokenHash(raw), id, Date.now() + 30 * DAY)
  res.cookie('zarix', raw, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure || process.env.APP_URL?.startsWith('https://') || false,
    maxAge: 30 * DAY,
  })
  respond(res, id)
}
const auth = z.object({
  email: z.string().trim().toLowerCase().max(240).pipe(z.email()),
  password: z.string().min(8).max(128),
})
const parse = express.json({ limit: '8mb' })
const attempts = limit(45)
api.get('/session', (req, res) => {
  const user = current(req)
  res.json(user ? snapshot(user) : null)
})
api.post('/register', attempts, parse, async (req, res) => {
  const { email, password, name, garage } = auth
    .extend({ name: z.string().trim().min(1).max(48), garage: garageSchema })
    .parse(req.body)
  if (garage.cars.length > 1) throw new Problem(403, 'Для нескольких автомобилей нужен Go или Pro.')
  const salt = randomBytes(16).toString('hex')
  const hash = await hashPassword(password, salt)
  const insert = db
    .prepare('INSERT OR IGNORE INTO users(email,name,salt,password,garage) VALUES(?,?,?,?,?)')
    .run(email, name, salt, hash.toString('hex'), JSON.stringify(garage))
  if (!insert.changes) throw new Problem(409, 'Этот адрес уже занят. Попробуйте войти.')
  signIn(req, res, Number(insert.lastInsertRowid))
})
api.post('/login', attempts, express.json({ limit: '4kb' }), async (req, res) => {
  const { email, password } = auth.parse(req.body)
  const user = db.prepare('SELECT id,salt,password FROM users WHERE email=?').get(email)
  const hash = await hashPassword(password, String(user?.salt ?? 'no-account'))
  if (!user || !timingSafeEqual(hash, Buffer.from(String(user.password), 'hex')))
    throw new Problem(401, 'Неверная почта или пароль.')
  signIn(req, res, Number(user.id))
})
api.post('/logout', (req, res) => {
  db.prepare('DELETE FROM sessions WHERE hash=?').run(token(req))
  res.clearCookie('zarix').json({ ok: true })
})
api.delete('/account', (req, res) => {
  db.prepare('DELETE FROM users WHERE id=?').run(authenticated(req).id)
  res.clearCookie('zarix').json({ ok: true })
})
api.put('/garage', parse, (req, res) => {
  const user = authenticated(req)
  const { version, garage } = z.object({ version: z.int(), garage: garageSchema }).parse(req.body)
  const prev = snapshot(user).garage
  const plan = planFor({ proUntil: user.pro_until, goUntil: user.go_until })
  if (garage.cars.length > Math.max(planLimits[plan], prev.cars.length))
    throw new Problem(403, 'Превышен лимит автомобилей для вашего тарифа.')
  if (
    plan === 'Free' &&
    garage.cars.some(
      (c) =>
        c.monthlyBudget != null &&
        c.monthlyBudget !== prev.cars.find((v) => v.id === c.id)?.monthlyBudget,
    )
  )
    throw new Problem(403, 'Для бюджета нужен Go или Pro.')
  const r = db
    .prepare('UPDATE users SET garage=?,version=version+1 WHERE id=? AND version=?')
    .run(JSON.stringify(garage), user.id, version)
  if (!r.changes)
    throw new Problem(409, 'Гараж изменился в другой вкладке. Обновите страницу и повторите правку.')
  respond(res, user.id)
})
api.post('/billing/redeem', limit(12), express.json({ limit: '2kb' }), (req, res) => {
  const user = authenticated(req)
  redeem(user.id, z.string().max(80).parse(req.body.promo))
  respond(res, user.id)
})
api.post('/billing/trial', (req, res) => {
  const user = authenticated(req)
  const now = Date.now()
  const r = db
    .prepare(
      'UPDATE users SET trial_used=1,pro_until=?,go_until=CASE WHEN go_until>? THEN go_until+? ELSE go_until END WHERE id=? AND trial_used=0 AND pro_until<=?',
    )
    .run(now + 14 * DAY, now, 14 * DAY, user.id, now)
  if (!r.changes) throw new Problem(409, 'Пробный период уже использован.')
  respond(res, user.id)
})
api.post('/billing/pay', limit(15), async (req, res) =>
  res.json(await createPayment(authenticated(req).id)),
)
api.post('/billing/check', limit(30), async (req, res) => {
  const u = authenticated(req)
  await checkPending(u.id)
  respond(res, u.id)
})
function reportCar(req: Request) {
  const u = authenticated(req)
  if (u.pro_until <= Date.now()) throw new Problem(403, 'Отчёт доступен с подпиской PRO.')
  const car = snapshot(u).garage.cars.find((c) => c.id === req.params.id)
  if (!car) throw new Problem(404, 'Автомобиль не найден.')
  return car
}
api.get('/report/:id', (req, res) =>
  res.json(forecast(reportCar(req), z.iso.date().parse(req.query.date ?? localDate()))),
)
api.get('/report/:id/csv', (req, res) => {
  const csv = journalCSV(reportCar(req))
  res.attachment('AutoZar1x.csv').type('text/csv').send(csv)
})
api.use((_req, res) => {
  res.status(404).json({ error: 'Запрос не найден.' })
})
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof Problem) res.status(err.status).json({ error: err.message })
  else if (err instanceof z.ZodError || err.status === 400)
    res.status(400).json({ error: 'Проверьте формат введённых данных.' })
  else if (err.status === 413) res.status(413).json({ error: 'Слишком большой объём данных.' })
  else {
    console.error('API error', err.name, err.code)
    res.status(500).json({ error: 'Ошибка сервера. Повторите позже.' })
  }
}
api.use(errors)
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true } })
  app.use(vite.middlewares)
} else {
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }))
  app.use(express.static('dist'))
}
export const server = app.listen(port, '0.0.0.0', () => console.log('AutoZar1x · порт ' + port))
