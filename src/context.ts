import { createContext, useContext } from 'react'
import {
  type Account,
  type Entry,
  type Garage,
  type Plan,
  type Car,
  type Kind,
  type Task,
  type Snapshot,
  shift,
} from '../shared/model.ts'
export const pages = {
  overview: 'Обзор',
  journal: 'Журнал',
  costs: 'Расходы',
  service: 'Обслуживание',
  garage: 'Гараж',
  news: 'Новости',
  searchId: 'Поиск по ID',
  channel: 'Официальный канал',
  updates: 'Центр обновлений',
  messages: 'Сообщения',
  socialProfile: 'Мой профиль',
  feed: 'Лента',
  community: 'Сообщество',
  places: 'Места',
  useful: 'Полезное',
  support: 'Поддержка',
  socialSupport: 'Поддержка',
  staff: 'STAFF MENU',
}
export type Page = keyof typeof pages
export type SupportCategory = 'support'|'reset'|'vag'
export type Popup =
  | {type:'support';category?:SupportCategory}
  | {
      type:
        | 'community'
        | 'security'
        | 'privacy'
        | 'supportReset'
        | 'organization'
        | 'legal'
        | 'devices'
        | 'backup'
        | 'appearance'
        | 'language'
    }
  | { type: 'entry'; scan?: boolean; entry?: Entry; kind?: Kind; task?: Task }
  | { type: 'editTask'; task?: Task }
  | { type: 'task'; task: Task }
  | { type: 'car'; vehicle?: Car }
  | { type: 'editProfile'; editing: boolean }
  | { type: 'budget' | 'trip' | 'book' | 'estimate' }
  | { type: 'pro'; tier?: 'Lite' | 'Go' | 'Pro' }
  | { type: 'recovery'; code: string; thenCar?: boolean; thenPro?: boolean; thenProfile?: boolean }
  | { type: 'auth'; register?: boolean; thenPro?: boolean; thenCar?: boolean }
  | { type: 'confirm'; title: string; description: string; action: () => unknown; positive?: string }
  | {
      type: 'selector' | 'demo' | 'bell' | 'profile' | 'report' | 'fuel' | 'odometer' | 'health'
    }
export interface AppContext {
  car: Car
  garage: Garage
  user: Account | null
  day: string
  pro: boolean
  plan: Plan
  busy: boolean
  back: () => void
  open: (m: Popup | null) => void
  go: (p: Page, filter?: Kind | 'important') => void
  save: (g: Garage, message?: string) => Promise<boolean>
  change: (c: Car, message?: string) => Promise<boolean>
  newCar: () => void
  watchIntro: () => void
  select: (id: string) => Promise<void>
  account: (data: Snapshot | null, entering?: boolean) => void
  toast: (s: string) => void
  run: (fn: () => Promise<void>) => Promise<void>
}
export const Store = createContext<AppContext>(null!)
export const useApp = () => useContext(Store)
export const fmt = (v: number, digits = 0) =>
  v
    .toLocaleString('ru-RU', { maximumFractionDigits: digits, minimumFractionDigits: digits })
    .replace(/\u00a0/g, ' ')
export const money = (v: number) => fmt(v, Number.isInteger(v) ? 0 : 2) + ' ₽'
export function showDate(date: string, year = false) {
  return new Date(date + 'T12:00:00')
    .toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: year ? 'long' : 'short',
      year: year ? 'numeric' : undefined,
    })
    .replace(' г.', '')
    .replace('.', '')
}
export function relative(d: string, today: string) {
  return d === today
    ? 'Сегодня'
    : d === shift(today, -1)
      ? 'Вчера'
      : showDate(d, d.slice(0, 4) !== today.slice(0, 4))
}
export function days(n: number) {
  const mod = n % 10
  return (
    fmt(n) +
    ' ' +
    (n % 100 >= 11 && n % 100 <= 14
      ? 'дней'
      : mod === 1
        ? 'день'
        : mod >= 2 && mod <= 4
          ? 'дня'
          : 'дней')
  )
}
export async function api<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
  const response = await fetch('./api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-AutoZar1x': '1' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(18000),
  })
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Сервер недоступен. Попробуйте позже.')
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Не удалось выполнить запрос.')
  return data as T
}
export function download(data: BlobPart, type: string, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}
export function calendar(task: Task, car: Car) {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&')
  const date = (s: string) => s.replaceAll('-', '')
  if (!task.dueDate) return
  const title = esc(car.name + ' · ' + task.title)
  const parts = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AutoZar1x//RU',
    'BEGIN:VEVENT',
    'UID:' + task.id + '-' + date(task.dueDate) + '@autozar1x',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART;VALUE=DATE:' + date(task.dueDate),
    'DTEND;VALUE=DATE:' + date(shift(task.dueDate, 1)),
    'SUMMARY:' + title,
    'DESCRIPTION:' + esc(task.note),
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + title,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
  download(parts.join('\r\n'), 'text/calendar;charset=utf-8', 'AutoZar1x.ics')
}
