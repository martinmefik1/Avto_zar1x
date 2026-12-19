import { aliasTag, reserved } from './aliases.ts'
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
type Access = Pick<Account, 'liteUntil' | 'goUntil' | 'proUntil' | 'trialUsed' | 'owner' | 'skew'>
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

async function openKey(token: string, id: string, invite?: string) {
  const [{ key, proUntil, blocked }, access] = await Promise.all([
    callAccount({ action: 'unlock', ...(invite ? { invite } : {}) }, token),
    membership('status').catch(() => null),
  ])
  if (blocked?.until && Date.parse(blocked.until)>Date.now())
    throw Error('AZ_BLOCKED:'+JSON.stringify({until:blocked.until,reason:blocked.reason||'Не указана'}))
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
  return {
    proUntil: data.proUntil,
    liteUntil: data.liteUntil || 0,
    goUntil: data.goUntil,
    trialUsed: data.trialUsed,
    owner: data.owner === true,
    skew: Number.isSafeInteger(data.serverTime) ? data.serverTime - Date.now() : 0,
  }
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
  const { proUntil, skew } = await checkMembership('status')
  if (proUntil <= Date.now() + (skew || 0)) throw Error('Откройте тариф Pro для просмотра отчёта.')
}

function formatted(code: string) {
  if (!/^[a-f0-9]{32}$/i.test(code)) throw Error('Код недоступен. Обратитесь в поддержку.')
  return code.match(/.{4}/g)!.join('-').toUpperCase()
}
export async function recoveryCode(phrase: string) {
  const session = await sessionForOwner()
  const { code } = await callAccount(
    { action: 'rotate', word: await wordProof(phrase) },
    session.access_token,
  )
  return formatted(code)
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
      vpn: 'Отключите VPN и повторите вход.',
      recovery: 'Проверьте почту и код. Возможно, код истёк или принадлежит другому запросу.',
      mail_unavailable: 'Отправка писем для восстановления пока недоступна. Используйте резервный код или кодовое слово.',
      credentials: 'Неверная почта или пароль.',
      unavailable: 'Не удалось создать аккаунт. Если вы уже регистрировались, войдите.',
      limit: 'Слишком много попыток. Повторите через 15 минут.',
      invalid: 'Проверьте почту и пароль.',
      unauthorized: 'Сессия закончилась. Войдите снова.',
      development: 'AutoZar1x в разработке. Доступ только по приглашению.',
      profile: 'Заполните профиль и выберите допустимый ID.',
      taken: 'Этот ID уже занят. Выберите другой.',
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
      email: localStorage.getItem('az-mask-' + id) || '',
      owner: current?.owner,
      skew: current?.skew,
      proUntil: current?.proUntil || 0,
      trialUsed: current?.trialUsed ?? false,
      liteUntil: current?.liteUntil || 0,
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

async function needsMfa(){
  const {data,error}=await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if(error)throw Error('Не удалось проверить второй фактор. Повторите вход.')
  return data.nextLevel==='aal2'&&data.currentLevel!=='aal2'
}
export async function completeMfa(code:string){
  const {data,error}=await client.auth.mfa.listFactors()
  const factor=data?.totp.find(f=>f.status==='verified')
  if(error||!factor||!/^\d{6}$/.test(code))throw Error('Введите шестизначный код из приложения.')
  const result=await client.auth.mfa.challengeAndVerify({factorId:factor.id,code})
  if(result.error)throw Error('Код неверный или устарел. Попробуйте новый.')
  const resultSnapshot=await resume()
  if(!resultSnapshot)throw Error('Не удалось завершить вход.')
  return resultSnapshot
}
export async function ownerMfaStatus(){
  await sessionForOwner()
  const {data,error}=await client.auth.mfa.listFactors()
  if(error)throw Error('Не удалось проверить настройки защиты.')
  return data.totp.some(f=>f.status==='verified')
}
export async function ownerMfaEnroll(){
  await sessionForOwner()
  if(await ownerMfaStatus())throw Error('Двухфакторная защита уже включена.')
  const {data,error}=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'AutoZar1x '+Date.now(),issuer:'AutoZar1x'})
  if(error)throw Error('Не удалось создать второй фактор. Проверьте настройки Supabase.')
  return {id:data.id,secret:data.totp.secret,qr:data.totp.qr_code}
}
export async function ownerMfaConfirm(id:string,code:string){
  await sessionForOwner()
  if(!/^\d{6}$/.test(code))throw Error('Введите шестизначный код.')
  const {error}=await client.auth.mfa.challengeAndVerify({factorId:id,code})
  if(error)throw Error('Код неверный или устарел.')
  await client.auth.signOut({scope:'others'})
}
export async function cancelMfaSetup(id:string){
  await sessionForOwner()
  const {data,error}=await client.auth.mfa.listFactors()
  if(error)throw Error('Не удалось проверить настройки защиты.')
  if(data.all.some(f=>f.id===id&&f.status==='unverified')){
    const result=await client.auth.mfa.unenroll({factorId:id})
    if(result.error)throw Error('Не удалось отменить настройку.')
  }
}
export async function resume() {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!session) return null
  if(await needsMfa())return null
  const id = session.user.id
  try {
    await openKey(session.access_token, id)
    return await load(id)
  } catch (e) {
    current = undefined
    if (e instanceof Error && e.message.startsWith('AutoZar1x в разработке')) { await client.auth.signOut({ scope: 'local' }); return null }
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
  invite?: string,
  slug?: string,
  nickname?: string,
  support?: {ticket:string;browser:string},
) {
  const { digest, credential } = await derive(email, password)
  const tokens = await callAccount({
    ...(word ? { word: await wordProof(word) } : {}),
    action: code || (!register && word) ? 'reset' : register ? 'register' : 'login',
    ...(register ? { consent: '2026-12-16', invite: invite || '', slug: slug || '', nickname: nickname || '' } : {}),
    digest,
    credential,
    ...(code ? { code: code.toLowerCase().replace(/[-\s]/g, '') } : {}),
    ...(support ? {supportTicket:support.ticket,supportBrowser:support.browser} : {}),
  })
  const { data, error } = await client.auth.setSession({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  })
  if (error || !data.user) throw Error('Не удалось открыть сессию. Попробуйте войти ещё раз.')
  const id = data.user.id
  rememberAddress(id, email)
  if(await needsMfa())throw Error('AZ_MFA_REQUIRED')
  try {
    await openKey(tokens.access_token, id, invite)
    const snapshot =
      register && (initial.profile || initial.cars.length)
        ? await storeGarage(initial, 0).catch(async (e) => {
            // A guest may already have the same name as a member. Preserve the garage and recovery flow.
            if (!initial.profile || e.message !== 'Имя недоступно. Выберите другой ник.') throw e
            return storeGarage(
              {
                ...initial,
                profile: { ...initial.profile, name: 'Водитель_' + crypto.randomUUID().slice(0, 10) },
              },
              0,
            )
          })
        : await load(id)
    return { ...snapshot, recovery: tokens.code ? formatted(tokens.code) : undefined }
  } catch (e) {
    if(e instanceof Error && e.message.startsWith('AZ_BLOCKED:')) {current=undefined;throw e}
    await logout()
    throw e
  }
}
function rememberAddress(id: string, email: string) {
  const [name, host] = email.trim().toLowerCase().split('@')
  localStorage.setItem(
    'az-mask-' + id,
    name.slice(0, name.length > 4 ? 2 : 1) +
      '•••' +
      (name.length > 3 ? name.slice(-1) : '') +
      '@' +
      host,
  )
}
export async function changePassword(email: string, password: string, next: string) {
  const prior = await sessionForOwner()
  const old = await derive(email, password)
  const updated = await derive(email, next)
  if(current?.owner&&(await client.auth.mfa.getAuthenticatorAssuranceLevel()).data?.currentLevel==='aal2'){
    const {error}=await client.auth.updateUser({password:updated.credential,current_password:old.credential})
    if(error)throw Error('Не удалось изменить пароль. Проверьте текущий пароль и почту.')
    await client.auth.signOut({scope:'others'})
    rememberAddress(prior.user.id,email)
    return localStorage.getItem('az-mask-'+prior.user.id)!
  }
  const tokens = await callAccount(
    { action: 'password', ...old, next: updated.credential },
    prior.access_token,
  )
  const { data, error } = await client.auth.setSession({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  })
  if (error || data.user?.id !== prior.user.id) throw Error('Пароль изменён. Войдите с новым паролем.')
  rememberAddress(prior.user.id, email)
  return localStorage.getItem('az-mask-' + prior.user.id)!
}
export async function storeGarage(garage: Garage, version: number, claimName = true) {
  if (!current) throw Error('Для сохранения войдите в аккаунт.')
  const id = current.id
  const name = garage.profile?.name
  if (claimName && name && !current.owner && reserved(name))
    throw Error('Имя недоступно. Выберите другой ник.')
  const names = claimName ? { nickname_tag: name ? await aliasTag(name) : null } : {}
  const box = await lock(garage, id)
  const query = version
    ? client
        .from(table)
        .update({ ...names, garage: box, version: version + 1 })
        .eq('user_id', id)
        .eq('version', version)
    : client.from(table).insert({ ...names, garage: box })
  const { data, error } = await query.select('version').maybeSingle()
  if (error?.message === 'name_taken') throw Error('Имя недоступно. Выберите другой ник.')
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
    localStorage.removeItem('az-mask-' + session.user.id)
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
  if (Array.from(phrase).length < 5)
    throw Error('Кодовое слово или фраза должны содержать хотя бы 5 символов.')
  return (await derive('', phrase, 'az1-word-v1:')).credential
}
async function sessionForOwner() {
  const {
    data: { session },
  } = await client.auth.getSession()
  if (!current || !session || current.id !== session.user.id) throw Error('Войдите снова.')
  return session
}
export async function setWord(value: string, previous: string) {
  const session = await sessionForOwner()
  const { code } = await callAccount(
    { action: 'word', word: await wordProof(value), code: previous.replace(/[-\s]/g, '').toLowerCase() },
    session.access_token,
  )
  return formatted(code)
}
export async function social<T>(op: string, args: Record<string, unknown> = {}): Promise<T> {
  await sessionForOwner()
  const { data, error } = await client.rpc('autozar1x_social', { op, args })
  const messages: Record<string, string> = {
    id_year_limit: 'ID можно менять только один раз в год. Остальные данные профиля доступны для изменения.',
    restricted: 'Действие ограничено настройками доступа.',
    invalid: 'Проверьте длину и формат полей.',
    pro: 'Эта настройка доступна с Pro.',
    taken: 'Имя или ID уже заняты либо зарезервированы. Выберите другие.',
    slug: 'Выберите другой ID. От 3 до 24 латинских букв, цифр или знаков _.',
    limit: 'Слишком много запросов. Повторите через 15 минут.',
    missing: 'Публикация или профиль недоступны.',
    profile: 'Сначала создайте профиль водителя.',
    plan: 'Лимит публикаций исчерпан. В Pro нет месячного лимита.',
  }
  if (error || data?.error)
    throw Error(messages[data?.error || error?.message] || 'Действие не выполнено. Проверьте поля и подключение.')
  if (['comment', 'post', 'seen'].includes(op)) window.dispatchEvent(new Event('az-inbox'))
  return data as T
}
export async function sbp(
  op: 'config' | 'create' | 'check',
  tier?: string,
  id?: string,
  period: 'month' | 'year' = 'month',
) {
  const session = await sessionForOwner()
  const { data, error } = await client.functions.invoke('sbp', {
    body: { op, period, tier: tier?.toLowerCase(), id },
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
    tier: 'lite' | 'go' | 'pro'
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
  const keys = sub.toJSON().keys
  await device('enable', { endpoint: sub.endpoint, p256dh: keys?.p256dh, auth: keys?.auth })
}

export async function signOutOthers() {
  await sessionForOwner()
  const { error } = await client.auth.signOut({ scope: 'others' })
  if (error) throw Error('Не удалось завершить другие сеансы.')
}
export async function syncAccess() {
  const { liteUntil, goUntil, proUntil, owner, skew, trialUsed } = await checkMembership('status')
  return { liteUntil, goUntil, proUntil, owner, skew, trialUsed }
}
export async function syncGarage(id: string) {
  return load(id)
}
export async function restricted() {
  const { data, error } = await client.rpc('autozar1x_access')
  return !error && !!data?.until
}
export function subscribe(id: string, signal: (name: string) => void) {
  const channel = client
    .channel('events:' + id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'autozar1x_events' }, (v) => {
      if ('topic' in v.new) signal(v.new.topic)
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') signal('sync')
    })
  return () => {
    void client.removeChannel(channel)
  }
}

export async function garageVersion(id: string) {
  const { data } = await client.from(table).select('version').eq('user_id', id).maybeSingle()
  return data?.version || 0
}

export async function publicNews<T>(before?: number): Promise<T> {
  const {data,error}=await client.rpc('autozar1x_news_public',{before_id:before??null})
  if(error) throw Error('Не удалось загрузить новости.')
  return data as T
}

export async function supportResetRequest(email:string,ticket:string,browser:string) {
  await callAccount({action:'supportResetRequest',email,ticket,browser})
}
export async function supportResetVerify(email:string,ticket:string,browser:string,code:string) {
  await callAccount({action:'supportResetVerify',email,ticket,browser,code})
}

export async function supportResetMail(email:string,ticket:string,browser:string) {
  await callAccount({action:'supportResetMail',email,ticket,browser})
}

export async function supportResetProof(email:string,ticket:string,browser:string,word:string) {
  await callAccount({action:'supportResetProof',email,ticket,browser,code:await wordProof(word)})
}

export async function supportResetCreate(email:string,browser:string):Promise<string> {
  const data=await callAccount({action:'supportResetCreate',email,browser})
  if(data.result!=='ok'||typeof data.ticket!=='string'||!(/^[a-f0-9]{32}$/.test(data.ticket)))throw Error('Запрос не зарегистрирован. Попробуйте ещё раз.')
  return data.ticket
}

export async function supportResetCheck(email:string,ticket:string,browser:string,code:string) {
  await callAccount({action:'supportResetCheck',email,ticket,browser,code})
}

export async function creatorHandle():Promise<string>{const {data,error}=await client.rpc('autozar1x_creator_link');if(error)throw Error('Не удалось загрузить ссылку');return typeof data==='string'?data:'zarix_pro'}
export async function experience<T>(op:string,args:Record<string,unknown>={}):Promise<T>{await sessionForOwner();const {data,error}=await client.rpc('autozar1x_experience',{op,args});if(error||data?.error)throw Error(data?.error==='pro'?'Доступно в Pro':data?.error==='invalid'?'Проверьте формат данных':data?.error==='restricted'?'Действие недоступно':'Не удалось сохранить настройку');return data as T}

export async function supportCenter<T>(op:string,args:Record<string,unknown>={}):Promise<T>{await sessionForOwner();const {data,error}=await client.rpc('autozar1x_support_center',{op,args});if(error||data?.error)throw Error(data?.error==='limit'?'Слишком много сообщений. Подождите немного.':data?.error==='closed'?'Обращение уже завершено. Обновите историю.':data?.error==='denied'?'Войдите в аккаунт повторно.':'Не удалось выполнить действие. Попробуйте ещё раз.');return data as T}

export async function supportResetChat<T>(email:string,ticket:string,browser:string,op:'send'|'history'|'rate',args:Record<string,string>={}):Promise<T>{return await callAccount({action:'supportResetChat',email,ticket,browser,op,...args}) as T}

export async function maintenanceOwner():Promise<boolean>{try{const {data:{session}}=await client.auth.getSession();if(!session)return false;const {data,error}=await client.rpc('autozar1x_maintenance_owner');return !error&&data===true}catch{return false}}
export async function staff<T>(op:string,args:Record<string,unknown>={}):Promise<T>{const {data,error}=await client.rpc('autozar1x_staff',{op,args});if(error||data?.error)throw Error(({denied:'Недостаточно прав',invite:'Код недействителен или уже использован',already:'Доступ уже выдан',assigned:'Обращение ведёт другой оператор',claim:'Сначала примите обращение',closed:'Обращение уже завершено',invalid:'Проверьте введённые данные',missing:'Объект не найден',mfa:'Включите двухфакторную аутентификацию для этого действия',owner_protected:'Основной аккаунт владельца защищён',reset_missing:'Создайте новый запрос на восстановление',already_used:'Код уже использован',reset_expired:'Срок запроса истёк',account_not_found:'Проверьте адрес почты в запросе',dialog_closed:'Примите обращение перед выдачей кода',verification:'Проверка запроса не пройдена',wrong_kind:'Нужен запрос на сброс пароля',bad_request:'Проверьте введённые данные',dialog:'Для кода сначала проведите диалог с пользователем',confirmation:'Требуется подтверждение',limit:'Достигнут лимит'} as Record<string,string>)[data?.error]||'Не удалось выполнить действие');if(['send','claim','close','reject','resetIssue'].includes(op)){void client.auth.getSession().then(({data:{session}})=>{if(session)void fetch(cloudUrl+'/functions/v1/telegram-admin/dispatch',{method:'POST',headers:{apikey:publishableKey,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:'{}'}).catch(()=>{})})}return data as T}
export async function maintenanceStaffControl():Promise<boolean>{try{const {data:{session}}=await client.auth.getSession();if(!session)return false;const {data,error}=await client.rpc('autozar1x_staff_control_access');return !error&&data===true}catch{return false}}


export async function mailStaffReport(month:string){
 const {data,error}=await client.functions.invoke('staff-month-report',{body:{month}})
 if(error)throw Error('Не удалось подтвердить отправку. Проверьте подключение и права доступа.')
 return String(data?.result)
}
