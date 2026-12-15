import { createClient } from '@supabase/supabase-js'
import { garageSchema, type Garage, type Snapshot, type Account } from '../shared/model.ts'
import { cloudUrl, publishableKey } from './runtime.ts'

// Migrate sessions in place. Never persist a password, phrase or unwrapped garage key.
const keyName = 'az1-auth-v1'
const prior = sessionStorage.getItem(keyName)
if (prior) {
  if (!localStorage.getItem(keyName)) localStorage.setItem(keyName, prior)
  sessionStorage.removeItem(keyName)
}
const client = createClient(cloudUrl, publishableKey, {
  auth: {
    storageKey: 'az1-auth-v1',
    storage: window.localStorage,
    detectSessionInUrl: false,
    persistSession: true,
    autoRefreshToken: true,
  },
})
const encoder = new TextEncoder()
type Access = Pick<Account, 'goUntil' | 'proUntil' | 'trialUsed'>
let current: ({ id: string; key: CryptoKey } & Access) | undefined

// Only a derived credential and an opaque email digest go to the account service.
function hex(bytes: Uint8Array) {
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}
async function derive(email: string, password: string, purpose = 'az1-key-v1:') {
  const address = email.trim().toLowerCase()
  const digest = hex(
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode('az1-email-v1:' + address))),
  )
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: encoder.encode(purpose + address),
        iterations: 600000,
      },
      material,
      256,
    ),
  )
  const credential = hex(bits.subarray(0, 32))
  bits.fill(0)
  return { digest, credential }
}
function base64(bytes: Uint8Array) {
  let data = ''
  for (let i = 0; i < bytes.length; i += 16384)
    data += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(data)
}
function bytes(data: string) {
  return Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
}
type Box = { alg: 'A256GCM-v1'; iv: string; data: string }
function keyFor(id: string) {
  if (!current || current.id !== id) throw Error('Войдите снова, чтобы открыть гараж.')
  return current.key
}
async function lock(garage: Garage, id: string): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(id) },
    keyFor(id),
    encoder.encode(JSON.stringify(garage)),
  )
  return { alg: 'A256GCM-v1', iv: base64(iv), data: base64(new Uint8Array(data)) }
}
async function unlock(box: Box, id: string) {
  try {
    if (box.alg !== 'A256GCM-v1') throw Error()
    const data = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(box.iv), additionalData: encoder.encode(id) },
      keyFor(id),
      bytes(box.data),
    )
    return garageSchema.parse(JSON.parse(new TextDecoder().decode(data)))
  } catch {
    throw Error('Гараж не удалось расшифровать. Записи не изменены. Войдите снова.')
  }
}

async function openKey(token: string, id: string) {
  const [{ key, proUntil }, access] = await Promise.all([
    callAccount({ action: 'unlock' }, token),
    membership('status').catch(() => null),
  ])
  if (!/^[0-9a-f]{64}$/.test(key)) throw Error('Не удалось открыть ключ гаража.')
  const material = Uint8Array.from((key as string).match(/../g)!, (x) => Number.parseInt(x, 16))
  current = {
    id,
    ...(access ?? { proUntil: proUntil || 0, goUntil: 0, trialUsed: !!proUntil }),
    key: await crypto.subtle.importKey('raw', material, 'AES-GCM', false, ['encrypt', 'decrypt']),
  }
  material.fill(0)
}

async function membership(operation: 'status' | 'redeem', promo?: string): Promise<Access> {
  const { data, error } = await client.rpc('autozar1x_membership', { operation, promo: promo ?? null })
  if (error)
    throw Error(
      error.code === '42501'
        ? 'Сессия истекла. Войдите снова.'
        : 'Не удалось проверить тариф. Повторите позже.',
    )
  if (data?.error === 'limit') throw Error('Слишком много попыток. Попробуйте через 15 минут.')
  if (data?.error === 'covered') throw Error('Подписка уже бессрочная. Промокод не списан.')
  if (data?.error) throw Error('Промокод недействителен, истёк или уже использован.')
  if (
    !Number.isSafeInteger(data?.proUntil) ||
    !Number.isSafeInteger(data?.goUntil) ||
    typeof data?.trialUsed !== 'boolean'
  )
    throw Error('Не удалось проверить тариф.')
  return { proUntil: data.proUntil, goUntil: data.goUntil, trialUsed: data.trialUsed }
}
async function checkMembership(operation: 'status' | 'redeem', promo?: string) {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!current || current.id !== session?.user.id) throw Error('Войдите снова.')
  const owner = current
  const access = await membership(operation, promo)
  if (current !== owner) throw Error('Войдите снова.')
  Object.assign(current, access)
  return current
}
export async function activate(operation: 'redeem' | 'status', promo?: string) {
  const { id } = await checkMembership(operation, promo)
  return load(id)
}
export async function requirePro() {
  const { proUntil } = await checkMembership('status')
  if (proUntil <= Date.now()) throw Error('Откройте тариф Pro для просмотра отчёта.')
}

export async function recoveryCode() {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!session) throw Error('Войдите снова.')
  const { code } = await callAccount({ action: 'rotate' }, session.access_token)
  return (code as string).match(/.{4}/g)!.join('-').toUpperCase()
}
export async function backup(garage: Garage) {
  if (!current) throw Error('Войдите в аккаунт.')
  return JSON.stringify(await lock(garage, current.id))
}
export async function restore(box: Box) {
  if (!current) throw Error('Войдите в аккаунт, из которого сохранена копия.')
  return unlock(box, current.id)
}
async function callAccount(body: Record<string, string>, token?: string) {
  const res = await fetch(cloudUrl + '/functions/v1/account', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: {
      'Content-Type': 'application/json',
      apikey: publishableKey,
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  })
  const data = await res.json()
  if (!res.ok) {
    const msgs: Record<string, string> = {
      recovery: 'Проверьте почту и код или кодовое слово. Если данные утеряны, обратитесь в поддержку.',
      credentials: 'Неверная почта или пароль.',
      unavailable: 'Не удалось создать аккаунт. Если вы уже регистрировались, войдите.',
      limit: 'Слишком много попыток. Повторите через 15 минут.',
      invalid: 'Проверьте почту и пароль.',
      unauthorized: 'Сессия закончилась. Войдите снова.',
    }
    throw Error(msgs[data.result] || 'Сервис входа временно недоступен.')
  }
  return data
}
function snapshot(id: string, garage: Garage, version: number): Snapshot {
  return {
    user: {
      id,
      name: garage.profile?.name || 'Водитель',
      email: '',
      proUntil: current?.proUntil || 0,
      trialUsed: current?.trialUsed ?? false,
      goUntil: current?.goUntil || 0,
      price: null,
    },
    garage,
    version,
  }
}
const table = 'autozar1x_garages'
async function load(id: string) {
  const { data, error } = await client
    .from(table)
    .select('garage,version')
    .eq('user_id', id)
    .maybeSingle()
  if (error) throw Error('Не удалось загрузить гараж. Проверьте подключение и повторите вход.')
  return data
    ? snapshot(id, await unlock(data.garage, id), data.version)
    : snapshot(id, { selected: '', cars: [] }, 0)
}

export async function resume() {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!session) return null
  const id = session.user.id
  try {
    await openKey(session.access_token, id)
    return await load(id)
  } catch (e) {
    current = undefined
    throw e
  }
}

export async function signIn(
  register: boolean,
  email: string,
  password: string,
  initial: Garage,
  code?: string,
  word?: string,
) {
  const { digest, credential } = await derive(email, password)
  const tokens = await callAccount({
    ...(word ? { word: await wordProof(word) } : {}),
    action: code || (!register && word) ? 'reset' : register ? 'register' : 'login',
    digest,
    credential,
    ...(code ? { code: code.toLowerCase().replace(/[-\s]/g, '') } : {}),
  })
  const { data, error } = await client.auth.setSession(tokens)
  if (error || !data.user) throw Error('Не удалось открыть сессию. Попробуйте войти ещё раз.')
  const id = data.user.id
  try {
    await openKey(tokens.access_token, id)
    if (register && (initial.profile || initial.cars.length)) return await storeGarage(initial, 0)
    return await load(id)
  } catch (e) {
    await logout()
    throw e
  }
}
export async function storeGarage(garage: Garage, version: number) {
  if (!current) throw Error('Для сохранения войдите в аккаунт.')
  const id = current.id
  const box = await lock(garage, id)
  const query = version
    ? client
        .from(table)
        .update({ garage: box, version: version + 1 })
        .eq('user_id', id)
        .eq('version', version)
    : client.from(table).insert({ garage: box })
  const { data, error } = await query.select('version').maybeSingle()
  if (error?.code === '23505' || (!data && !error))
    throw Error('Гараж изменился на другом устройстве. Обновите страницу.')
  if (error || !data)
    throw Error('Не удалось сохранить гараж. Проверьте соединение и повторите попытку.')
  return snapshot(id, garage, data.version)
}
export async function logout(remove = false) {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (session) {
    if (localStorage.getItem('az-notify-' + session.user.id) === 'push')
      await pushSwitch(false).catch(() => {})
    localStorage.removeItem('az-notify-' + session.user.id)
    localStorage.removeItem('az-order-' + session.user.id)
  }
  if (remove) {
    if (!session) throw Error('Войдите снова.')
    await callAccount({ action: 'delete' }, session.access_token)
  }
  current = undefined
  await client.auth.signOut({ scope: 'local' })
  sessionStorage.removeItem(keyName)
  localStorage.removeItem(keyName)
}

async function wordProof(value: string) {
  const phrase = value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
  if (phrase.length < 10) throw Error('Кодовое слово или фраза должны содержать хотя бы 10 символов.')
  return (await derive('', phrase, 'az1-word-v1:')).credential
}
async function sessionForOwner() {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!current || !session || current.id !== session.user.id) throw Error('Войдите снова.')
  return session
}
export async function setWord(value: string) {
  const session = await sessionForOwner()
  await callAccount({ action: 'word', word: await wordProof(value) }, session.access_token)
}
export async function social<T>(op: string, args: Record<string, unknown> = {}): Promise<T> {
  await sessionForOwner()
  const { data, error } = await client.rpc('autozar1x_social', { op, args })
  const messages: Record<string, string> = {
    taken: 'Этот ID уже занят. Выберите другой.',
    slug: 'Выберите другой ID. От 3 до 24 латинских букв, цифр или знаков _.',
    limit: 'Слишком много запросов. Повторите через 15 минут.',
    missing: 'Публикация или профиль недоступны.',
    profile: 'Сначала создайте профиль водителя.',
    plan: 'Лимит публикаций исчерпан. В Pro нет месячного лимита.',
  }
  if (error || data?.error)
    throw Error(messages[data?.error] || 'Действие не выполнено. Проверьте поля и подключение.')
  if (['comment', 'post', 'seen'].includes(op)) window.dispatchEvent(new Event('az-inbox'))
  return data as T
}
export async function sbp(op: 'config' | 'create' | 'check', tier?: string, id?: string) {
  const session = await sessionForOwner()
  const { data, error } = await client.functions.invoke('sbp', {
    body: { op, tier: tier?.toLowerCase(), id },
    headers: { Authorization: 'Bearer ' + session.access_token },
  })
  if (error || data?.error || (!data?.ready && op === 'create' && !data?.url))
    throw Error(
      data?.error === 'covered'
        ? 'Бессрочная подписка уже действует.'
        : 'Не удалось проверить платёж. Повторите проверку позже.',
    )
  return data as {
    url?: string
    ready?: boolean
    tier: 'go' | 'pro'
    id?: string
    test?: boolean
    canceled?: boolean
    paid?: boolean
    untilMs?: number
  }
}

export async function device(op: 'enable' | 'disable' | 'schedule', args: Record<string, unknown>) {
  await sessionForOwner()
  const r = await client.rpc('autozar1x_device', { op, args })
  if (r.error || !r.data) throw Error('Не удалось сохранить параметры уведомлений.')
}
export async function pushSwitch(on: boolean) {
  const session = await sessionForOwner()
  if (!navigator.serviceWorker || !('PushManager' in window)) throw Error('unsupported')
  const reg = await navigator.serviceWorker.register('./az-worker.js')
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!on) {
    await device('disable', { endpoint: sub?.endpoint })
    await sub?.unsubscribe()
    return
  }
  if (!sub) {
    const r = await client.functions.invoke('push', {
      body: {},
      headers: { Authorization: 'Bearer ' + session.access_token },
    })
    if (!r.data?.key) throw Error('push key')
    const key = Uint8Array.from(atob(r.data.key.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.charCodeAt(0),
    )
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
  }
  await device('enable', { endpoint: sub.endpoint })
}
