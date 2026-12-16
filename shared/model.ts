import { z } from 'zod'
export const categories = {
  fuel: 'Заправка',
  service: 'ТО',
  repair: 'Ремонт',
  wash: 'Мойка',
  tires: 'Шиномонтаж',
  insurance: 'Страховка',
  parking: 'Парковка',
  fine: 'Штраф',
  other: 'Другое',
  mileage: 'Пробег',
  note: 'Заметка',
}
export const conditions = { ok: 'Всё в норме', check: 'Нужна проверка', repair: 'В ремонте' }
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/)
const km = z.int().min(0).max(9999999)
const amount = z.number().min(0).max(99999999)
const title = z.string().trim().min(1).max(90)
const date = z.iso.date()
const note = z.string().max(2000)
const record = z
  .object({
    id,
    title,
    date,
    kind: z.enum(Object.keys(categories) as Kind[]),
    km: km.optional(),
    cost: amount,
    receipt: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    liters: z.number().positive().max(5000).optional(),
    full: z.boolean().optional(),
    important: z.boolean(),
    note,
    place: z.string().max(120),
  })
  .refine((e) => e.kind !== 'fuel' || (e.liters && e.km != null))
  .refine((e) => e.kind !== 'mileage' || e.km != null)
const task = z
  .object({
    id,
    title,
    dueKm: km.optional(),
    dueDate: date.optional(),
    startKm: km,
    startDate: date,
    intervalKm: km.positive().optional(),
    intervalMonths: z.int().min(1).max(240).optional(),
    budget: amount,
    note,
  })
  .refine((t) => t.dueKm != null || t.dueDate)
function unique(items: { id: string }[]) {
  return items.length === new Set(items.map((i) => i.id)).size
}
const photo = z
  .string()
  .max(380000)
  .regex(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/)
const driver = z.object({
  name: z.string().trim().min(1).max(48),
  city: z.string().trim().max(64).optional(),
  drivingSince: z.int().min(1900).max(2100).optional(),
  avatar: photo.max(120000).optional(),
})
const catalogImage = z
  .string()
  .max(300)
  .regex(
    /^https:\/\/(?:cdcssl\.ibsrv\.net\/autodata\/images\/\?img=[A-Z0-9]+\.jpg&width=1024|s\.auto\.drom\.ru\/[a-z0-9_/-]+\.jpg|imgd\.aeplcdn\.com\/[a-z0-9_/-]+\.(?:jpe?g|png)(?:\?q=80)?)$/i,
  )
export const catalogMedia = z.object({
  image: catalogImage.optional(),
  colors: z
    .array(
      z.object({
        name: z.string().max(96),
        hex: z
          .string()
          .regex(/^[a-f0-9]{6}$/i)
          .optional(),
        image: catalogImage.optional(),
      }),
    )
    .max(80),
  source: z
    .string()
    .regex(/^https:\/\/www\.(?:carwale|carsdirect|autopadre|drom)\.(?:ru|com)\//)
    .optional(),
  photoSource: z
    .string()
    .regex(/^https:\/\/www\.(?:carwale|carsdirect|autopadre|drom)\.(?:ru|com)\//)
    .optional(),
})
export type CatalogMedia = z.infer<typeof catalogMedia>
const vehicle = z.object({
  id,
  name: z.string().trim().min(1).max(112),
  make: z.string().max(48).optional(),
  model: z.string().max(64).optional(),
  generation: z.string().max(96).optional(),
  color: z.string().max(96).optional(),
  catalogImage: catalogImage.optional(),
  baseImage: catalogImage.optional(),
  plate: z.string().max(16),
  year: z.int().min(1886).max(2100),
  engine: z.string().max(28),
  power: z.number().min(0).max(10000).optional(),
  fuel: z.string().max(32),
  vin: z.string().max(30),
  condition: z.enum(['ok', 'check', 'repair']),
  details: note,
  monthlyBudget: amount.positive().optional(),
  photo: photo.optional(),
  entries: z.array(record).max(15000).refine(unique).refine(orderedMileage),
  tasks: z.array(task).max(300).refine(unique),
})
export const garageSchema = z
  .object({
    profile: driver.optional(),
    selected: id.or(z.literal('')),
    cars: z.array(vehicle).max(15).refine(unique),
  })
  .refine((g) => !g.cars.length || g.cars.some((c) => c.id === g.selected))
export type Kind = keyof typeof categories
export type Entry = z.infer<typeof record>
export type Task = z.infer<typeof task>
export type Car = z.infer<typeof vehicle>
export type Garage = z.infer<typeof garageSchema>
export interface Account {
  owner?: boolean
  skew?: number
  id?: string
  name: string
  email: string
  proUntil: number
  liteUntil?: number
  goUntil: number
  trialUsed: boolean
  price: number | null
}
export type Plan = 'Free' | 'Lite' | 'Go' | 'Pro'
export const planLimits: Record<Plan, number> = { Free: 1, Lite: 1, Go: 2, Pro: 15 }
export const planPrice = { Lite: 99, Go: 199, Pro: 499 }
export function planFor(
  user: Pick<Account, 'proUntil' | 'goUntil' | 'liteUntil' | 'skew'> | null,
  now = Date.now() + (user?.skew || 0),
): Plan {
  if (user && user.proUntil > now) return 'Pro'
  return user && user.goUntil > now ? 'Go' : user && (user.liteUntil ?? 0) > now ? 'Lite' : 'Free'
}
export interface Snapshot {
  user: Account
  garage: Garage
  version: number
}
export const demoId = 'example-bmw'
export function uid() {
  return crypto.randomUUID()
}
export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function shift(iso: string, days: number, months = 0) {
  const d = new Date(iso + 'T12:00:00')
  const day = d.getDate()
  d.setMonth(d.getMonth() + months, 1)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last) + days)
  return localDate(d)
}
export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
}
export const recent = (a: Entry, b: Entry) => b.date.localeCompare(a.date) || (b.km ?? -1) - (a.km ?? -1)
export function mileage(c: Car) {
  return c.entries.reduce((max, e) => Math.max(max, e.km ?? 0), 0)
}
export function orderedMileage(entries: Entry[]) {
  const reading = entries.filter((e) => e.km != null).sort(recent)
  return reading.every((e, i) => i === 0 || e.km! <= reading[i - 1].km!)
}
export function taskInfo(t: Task, odometer: number, day: string) {
  const km = t.dueKm != null ? t.dueKm - odometer : Infinity
  const days = t.dueDate ? daysBetween(day, t.dueDate) : Infinity
  const late = km <= 0 || days <= 0
  const soon = km <= 1500 || days <= 30
  // A reached deadline must take precedence over estimates of future use.
  const byKm = km <= 0 ? (days > 0 || km / 50 <= days) : days <= 0 ? false : km / 50 <= days
  const ratio = (left: number, total: number) =>
    left <= 0 ? 1 : Math.max(0, 1 - left / Math.max(1, total))
  const progress = Math.max(
    t.dueKm != null ? ratio(km, t.dueKm - t.startKm) : 0,
    t.dueDate ? ratio(days, daysBetween(t.startDate, t.dueDate)) : 0,
  )
  return { km, days, late, soon, byKm, progress, rank: Math.min(km / 50, days) }
}
export function schedule(car: Car, day: string) {
  const current = mileage(car)
  return car.tasks
    .map((task) => ({ task, ...taskInfo(task, current, day) }))
    .sort((a, b) => a.rank - b.rank)
}
export function complete(car: Car, t: Task, e: Entry, repeat: boolean): Car {
  const tasks = car.tasks.filter((a) => a.id !== t.id)
  if (repeat && (t.intervalKm || t.intervalMonths)) {
    const startKm = e.km ?? mileage(car)
    tasks.push({
      ...t,
      id: uid(),
      startKm,
      startDate: e.date,
      dueKm: t.intervalKm ? startKm + t.intervalKm : undefined,
      dueDate: t.intervalMonths ? shift(e.date, 0, t.intervalMonths) : undefined,
    })
  }
  return { ...car, tasks, entries: [e, ...car.entries] }
}
export function total(items: Entry[]) {
  return Math.round(items.reduce((s, e) => s + Math.round(e.cost * 100), 0)) / 100
}
// One actual odometer reading per day; no invented mileage for missing dates.
export function mileageHistory(items: Entry[], day?: string) {
  const values = new Map<string, number>()
  for (const e of items) {
    if (e.km == null || (day && e.date > day)) continue
    values.set(e.date, Math.max(values.get(e.date) ?? 0, e.km))
  }
  return [...values].sort(([a],[b]) => a.localeCompare(b)).map(([date, km]) => ({date,km}))
}
export function distance(items: Entry[]) {
  const values = items.flatMap((e) => (e.km == null ? [] : [e.km]))
  return values.length > 1 ? Math.max(...values) - Math.min(...values) : 0
}
// A fill closes a trip only at the next full tank. Include interim top-ups.
export function tanks(entries: Entry[]) {
  let previous: number | undefined,
    liters = 0
  const spans: { km: number; liters: number; rate: number; date: string }[] = []
  for (const e of entries
    .filter((i) => i.kind === 'fuel')
    .sort(recent)
    .reverse()) {
    liters += e.liters!
    if (!e.full) continue
    if (previous != null && e.km! > previous) {
      const km = e.km! - previous
      spans.push({ km, liters, rate: (liters * 100) / km, date: e.date })
    }
    previous = e.km
    liters = 0
  }
  return spans
}
export function average(items: ReturnType<typeof tanks>) {
  const km = items.reduce((sum, t) => sum + t.km, 0)
  return km ? (items.reduce((sum, t) => sum + t.liters, 0) * 100) / km : undefined
}
