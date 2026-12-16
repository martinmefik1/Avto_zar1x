import { SupportIdentity, SupportWarning } from './Support.tsx'
import { useEffect, useState } from 'react'
import {
  Check,
  ChevronRight,
  ShieldCheck,
  Globe2,
  Palette,
  LockKeyhole,
  Bell,
  HardDrive,
  Headphones,
  FileText,
  KeyRound,
  Smartphone,
  Cookie,
  LogOut,
  UsersRound,
  Monitor,
  MessageCircle,
  RefreshCw,
  ShieldOff,
} from 'lucide-react'
import { useApp, type Popup } from './context.ts'
import type { Plan } from '../shared/model.ts'
import { mediaRoot, pagesBuild } from './runtime.ts'
import { Contacts } from './Support.tsx'
import { Field } from './EntryForm.tsx'

const consent = 'az-cookies-v1'
function readPref(name: string) {
  try {
    return (
      sessionStorage.getItem('az_' + name) ||
      document.cookie
        .split('; ')
        .find((x) => x.startsWith('az_' + name + '='))
        ?.split('=')[1]
    )
  } catch {
    return null
  }
}
function setCookie(name: string, v: string) {
  const scope = location.pathname.replace(/[^/]*$/, '')
  document.cookie =
    'az_' +
    name +
    '=' +
    v +
    '; Path=' +
    scope +
    '; Max-Age=' +
    (v ? 15552000 : 0) +
    '; SameSite=Lax' +
    (location.protocol === 'https:' ? '; Secure' : '')
}
function pref(name: string, v: string) {
  sessionStorage.setItem('az_' + name, v)
  if (localStorage.getItem(consent) === 'yes') setCookie(name, v)
  initPrefs()
}
let appearanceTier: Plan|'OWNER'='Free'
const appearanceKeys=['accent','density','corners','background','customAccent'] as const
const accentColors:Record<string,string>={lime:'#bdff4c',blue:'#69acff',violet:'#b194ff',red:'#ff777c',orange:'#ffb257',teal:'#53d4d1',gold:'#ffd36b'}
export function setAppearanceTier(plan:Plan, owner=false){
  appearanceTier=owner?'OWNER':plan
  initPrefs()
}
export function initPrefs() {
  const el = document.documentElement
  el.dataset.motion = readPref('motion') === 'off' ? 'off' : 'on'
  el.dataset.size = readPref('size') === 'big' ? 'big' : 'normal'
  el.lang = readPref('lang') === 'be' ? 'be' : 'ru'
  const full=appearanceTier==='Pro'||appearanceTier==='OWNER'
  const go=full||appearanceTier==='Go'
  const key=readPref('accent')||'lime'
  const custom=readPref('customAccent')||''
  const color=appearanceTier==='OWNER'&&key==='custom'&&/^#[0-9a-f]{6}$/i.test(custom)?custom:go&&(full||['lime','blue','violet'].includes(key))?(accentColors[key]||accentColors.lime):accentColors.lime
  el.style.setProperty('--lime',color)
  el.style.setProperty('--az-accent',color)
  el.dataset.density=full&&readPref('density')==='compact'?'compact':'normal'
  el.dataset.corners=full&&readPref('corners')==='square'?'square':full&&readPref('corners')==='round'?'round':'normal'
  el.dataset.background=appearanceTier==='OWNER'&&readPref('background')==='midnight'?'midnight':full&&readPref('background')==='graphite'?'graphite':'default'
}
initPrefs()
export const legal = (name: string) => mediaRoot + 'legal/' + name + '.html'
export function Cookies({ settings = false }: { settings?: boolean }) {
  const [state, set] = useState(() => localStorage.getItem(consent))
  if (!settings && state) return null
  function choose(value: string) {
    set(value)
    localStorage.setItem(consent, value)
    for (const name of ['lang', 'motion', 'size',...appearanceKeys]) {
      const now = readPref(name)
      if (now) sessionStorage.setItem('az_' + name, now)
      setCookie(
        name,
        value === 'yes' ? now || '' : '',
      )
    }
  }
  return (
    <aside className={settings ? 'cookie-box' : 'cookie-box cookie-float'} aria-label="Настройки cookie">
      <strong>
        <Cookie size={19} /> Настройки cookie
      </strong>
      <p>
        Запомнить язык, размер текста и анимации на 180 дней? Без этих cookie настройки действуют до
        закрытия вкладки. Для входа используется хранилище браузера.{' '}
        <a target="_blank" rel="noreferrer" href={legal('privacy')}>
          Подробнее
        </a>
      </p>
      <div>
        <button className="btn secondary" aria-pressed={state === 'no'} onClick={() => choose('no')}>
          Только необходимые
        </button>
        <button className="btn primary" aria-pressed={state === 'yes'} onClick={() => choose('yes')}>
          Разрешить
        </button>
      </div>
    </aside>
  )
}
const settings = [
  ['security', 'Безопасность', ShieldCheck, '#20a97a'],
  ['devices', 'Устройства и входы', Smartphone, '#4e86ff'],
  ['privacy', 'Конфиденциальность', LockKeyhole, '#9b69f7'],
  ['bell', 'Уведомления', Bell, '#ee535f'],
  ['appearance', 'Оформление', Palette, '#de7e33'],
  ['language', 'Язык', Globe2, '#119dcc'],
  ['backup', 'Данные и резервные копии', HardDrive, '#6582d6'],
  ['support', 'Поддержка', Headphones, '#4698db'],
  ['legal', 'Документы и cookie', FileText, '#6f7a94'],
] as const
export function SettingsRows() {
  const { user, open } = useApp()
  return (
    <div className="settings-sections">
      {settings.map(
        ([type, name, Icon, bg]) =>
          !(['security', 'devices', 'privacy'].includes(type) && (!user || !pagesBuild)) &&
          !(type === 'bell' && !user) && (
            <button key={type} onClick={() => open({ type } as Popup)}>
              <i style={{ background: bg }}>
                <Icon size={18} />
              </i>
              <b>{name}</b>
              {type === 'language' && (
                <small>{document.documentElement.lang === 'be' ? 'Беларуская' : 'Русский'}</small>
              )}
              <ChevronRight size={17} />
            </button>
          ),
      )}
    </div>
  )
}
export function Choices({ language = false }: { language?: boolean }) {
  const [, redraw] = useState(0)
  const {plan,user,open}=useApp()
  const full=plan==='Pro'||!!user?.owner
  const go=full||plan==='Go'
  function change(k: string, v: string) {
    pref(k, v)
    redraw((n) => n + 1)
    if (k === 'lang') location.reload()
  }
  const option = (k: string, v: string, label: string, def: string) => (
    <button key={v} aria-pressed={(readPref(k) || def) === v} onClick={() => change(k, v)}>
      {label}
      {(readPref(k) || def) === v && <Check size={18} />}
    </button>
  )
  return (
    <div className="options stack">
      {language ? (
        <>
          <div>
            {option('lang', 'ru', 'Русский', 'ru')}
            {option('lang', 'be', 'Беларуская', 'ru')}
          </div>
          <small>
            Язык интерфейса изменится после автоматической перезагрузки. Записи, документы и сообщения
            останутся на языке оригинала.
          </small>
        </>
      ) : (
        <>
          <b>Анимации</b>
          <div>
            {option('motion', 'on', 'Плавные переходы', 'on')}
            {option('motion', 'off', 'Без анимаций', 'on')}
          </div>
          <b>Размер текста</b>
          <div>
            {option('size', 'normal', 'Обычный', 'normal')}
            {option('size', 'big', 'Увеличенный', 'normal')}
          </div>
          <div className="az-appearance-preview"><span>Предпросмотр</span><strong>AutoZar1x</strong><small>Ваш стиль, ваш автомобиль</small><span className="btn primary">Основная кнопка</span></div>
          <b>Акцентный цвет · Go</b>
          {go?<div className="az-appearance-colors">{Object.entries(accentColors).filter(([k])=>full||['lime','blue','violet'].includes(k)).map(([k,color])=><button key={k} aria-label={k} title={k} aria-pressed={(readPref('accent')||'lime')===k} style={{background:color}} onClick={()=>change('accent',k)}>{(readPref('accent')||'lime')===k&&<Check size={18}/>}</button>)}</div>:<button className="btn secondary" onClick={()=>open({type:'pro',tier:'Go'})}>Открыть настройки Go</button>}
          <b>Расширенное оформление · Pro</b>
          {full?<><small>Плотность интерфейса</small><div>{option('density','normal','Стандартная','normal')}{option('density','compact','Компактная','normal')}</div><small>Форма карточек</small><div>{option('corners','normal','Стандартная','normal')}{option('corners','square','Строгая','normal')}{option('corners','round','Мягкая','normal')}</div><small>Фон</small><div>{option('background','default','Классический','default')}{option('background','graphite','Графитовый','default')}</div></>:<button className="btn secondary" onClick={()=>open({type:'pro',tier:'Pro'})}>Открыть настройки Pro</button>}
          {user?.owner&&<><b>Эксклюзивно для OWNER</b><div>{option('background','midnight','Ночной фон','default')}</div><Field title="Свой акцентный цвет"><input type="color" value={/^#[0-9a-f]{6}$/i.test(readPref('customAccent')||'')?readPref('customAccent')!:'#bdff4c'} onChange={e=>{pref('customAccent',e.target.value);change('accent','custom')}}/></Field><small>Произвольный цвет для интерфейса владельца.</small></>}
          <button className="text-button" onClick={()=>{for(const k of appearanceKeys)pref(k,'');redraw(n=>n+1)}}>Сбросить оформление</button><small>Оформление сохраняется на этом устройстве. После окончания тарифа недоступные параметры отключаются.</small>
        </>
      )}
    </div>
  )
}
export function Docs() {
  return (
    <div className="stack">
      <div className="settings-sections">
        {(
          [
            ['offer', 'Публичная оферта'],
            ['privacy', 'Политика обработки данных'],
            ['consent', 'Согласие на обработку данных'],
            ['sharing', 'Согласие на публикацию профиля'],
          ] as const
        ).map(([id, title]) => (
          <a key={id} href={legal(id)} target="_blank" rel="noreferrer">
            <FileText size={19} />
            {title}
            <ChevronRight size={16} />
          </a>
        ))}
      </div>
      <Cookies settings />
      <details className="legal-credit">
        <summary>Лицензии и материалы</summary>
        <p>
          3D-модель автомобиля для обложки —{' '}
          <a
            href="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept"
            target="_blank"
            rel="noreferrer"
          >
            Car Concept
          </a>
          , Eric Chadwick © 2024 Darmstadt Graphics Group GmbH,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
          . Адаптация модели, свет и материалы AutoZar1x.
        </p>
        <p>
          Списки VPN — X4BNet. Данные сетей —{' '}
          <a href="https://www.iplocate.io" target="_blank" rel="noreferrer">
            IPLocate.io
          </a>
          .
        </p>
      </details>
    </div>
  )
}
export function SupportPage({ full = false }: { full?: boolean }) {
  const { open } = useApp()
  return (
    <div className={'support-screen stack' + (full ? ' full-support' : '')}>
      <div className="support-feature">
        <SupportIdentity/>
        <h2>Официальная поддержка AutoZar1x</h2>
        <SupportWarning/>
        <p>Напишите в Telegram или на почту. Для вопроса по оплате укажите дату, тариф и ID профиля.</p>
        <Contacts />
        {pagesBuild&&<button className="btn secondary full" onClick={()=>open({type:'supportReset'})}><KeyRound size={18}/> Сбросить пароль через поддержку</button>}
      </div>
      <div className="faq">
        <h3>Частые вопросы</h3>
        {[
          [
            'Платёж прошёл, где подписка?',
            'В разделе «Тарифы и промокоды» нажмите «Обновить статус». Если деньги списаны, не платите повторно. Напишите нам.',
          ],
          [
            'Как восстановить доступ?',
            'Выберите «Войти», затем «Забыли пароль?». Подойдёт кодовое слово или резервный код. Если оба утеряны, свяжитесь с поддержкой.',
          ],
          [
            'Как включить уведомления на iPhone?',
            'В Safari нажмите «Поделиться» и «На экран Домой». Откройте приложение с иконки и нажмите на колокольчик.',
          ],
          [
            'Как убрать фото из сообщества?',
            'В разделе «Конфиденциальность» отключите показ фото. Это не удалит фото из личного гаража.',
          ],
          [
            'Почему сайт просит выключить VPN?',
            'Сервис рассчитан на водителей России и Беларуси. Отключите VPN и обновите страницу. При ошибке сообщите нам своего оператора связи.',
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
        <button className="text-button" onClick={() => open({ type: 'legal' })}>
          Документы и cookie <ChevronRight size={17} />
        </button>
      </div>
      <small>
        Не отправляйте пароли, данные карты, кодовые слова и резервные коды. ИНН 500124268460
      </small>
    </div>
  )
}
type SecurityData = {
  word: boolean
  sessions: { device: string; last: string; started: string; current: boolean }[]
}
function when(v: string) {
  return new Date(v).toLocaleString(document.documentElement.lang === 'be' ? 'be-BY' : 'ru-RU', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}
function OwnerMfa(){
  const {run,busy,toast}=useApp()
  const [enabled,setEnabled]=useState<boolean>()
  const [setup,setSetup]=useState<{id:string;secret:string}>()
  const [otp,setOtp]=useState('')
  useEffect(()=>{void import('./cloud.ts').then(c=>c.ownerMfaStatus()).then(setEnabled).catch(()=>{})},[])
  return <section className="secure-box stack az-mfa"><h3>Двухфакторная защита владельца</h3><p>{enabled?'Включена. При новом входе нужен одноразовый код.':'Подключите приложение-аутентификатор. Второй фактор станет обязательным только после проверки кода.'}</p>{enabled===false&&!setup&&<button className="btn secondary" disabled={busy} onClick={()=>void run(async()=>{setSetup(await (await import('./cloud.ts')).ownerMfaEnroll())})}>Настроить 2FA</button>}{setup&&<form className="stack" onSubmit={e=>{e.preventDefault();void run(async()=>{await (await import('./cloud.ts')).ownerMfaConfirm(setup.id,otp);setSetup(undefined);setOtp('');setEnabled(true);toast('Двухфакторная защита активирована')})}}><p>В приложении «Пароли» на iPhone или другом аутентификаторе добавьте ключ настройки для AutoZar1x. Сохраните резервную копию ключа в защищённом месте.</p><code className="az-mfa-secret">{setup.secret}</code><button type="button" className="btn secondary" onClick={()=>void navigator.clipboard.writeText(setup.secret).then(()=>toast('Ключ скопирован'))}>Скопировать ключ настройки</button><Field title="Код из приложения"><input value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></Field><button className="btn primary" disabled={busy||otp.length!==6}>Включить защиту</button></form>}</section>
}
export function Security({ devices = false }: { devices?: boolean }) {
  const { user, run, busy, open, toast } = useApp()
  const [data, set] = useState<SecurityData>()
  const [emailHint, mask] = useState(
    () => (user?.id && localStorage.getItem('az-mask-' + user.id)) || user?.email,
  )
  const [error, setError] = useState('')
  function load() {
    import('./cloud.ts')
      .then((c) => c.social<SecurityData>('security'))
      .then(set)
      .catch((e) => setError(e.message))
  }
  useEffect(load, [])
  if (!user) return null
  if (devices)
    return (
      <div className="stack">
        <h3>Активные сеансы</h3>
        {data?.sessions.map((s, i) => (
          <div className="device-row" key={i}>
            {/iOS|Android/.test(s.device) ? <Smartphone /> : <Monitor />}
            <div>
              <b>{s.device}</b>
              {s.current && <strong> · Это устройство</strong>}
              <small>Вход {when(s.started)}</small>
              <small>Обновление {when(s.last)}</small>
            </div>
          </div>
        ))}
        {error || (!data && 'Проверяем устройства…')}
        {data?.sessions.some((s) => !s.current) && (
          <button
            disabled={busy}
            className="btn secondary"
            onClick={() =>
              run(async () => {
                await (await import('./cloud.ts')).signOutOthers()
                load()
                toast('Другие сеансы завершены')
              })
            }
          >
            <LogOut size={18} />
            Завершить другие сеансы
          </button>
        )}
      </div>
    )
  function submit(e: React.FormEvent<HTMLFormElement>, isWord: boolean) {
    e.preventDefault()
    const form = e.currentTarget,
      d = new FormData(form)
    const phrase = String(d.get('phrase') || '')
    void run(async () => {
      const c = await import('./cloud.ts')
      const code = isWord ? await c.setWord(phrase, String(d.get('code'))) : await c.recoveryCode(phrase)
      form.reset()
      open({ type: 'recovery', code })
      toast(
        isWord
          ? 'Фраза изменена. Сохраните новый резервный код.'
          : 'Новый код готов. Старый больше не действует.',
      )
    })
  }
  return (
    <div className="stack security">
      <div className="device-row">
        <ShieldCheck />
        <div>
          <b>Почта для входа</b>
          <small>{emailHint || 'Маска адреса появится при следующем входе по паролю.'}</small>
        </div>
      </div>
      <button className="tool-row card" onClick={() => open({ type: 'devices' })}>
        <Smartphone />
        <span>Устройства и входы</span>
        <ChevronRight size={18} />
      </button>
      {error && <p>{error}</p>}
      {user.owner&&<OwnerMfa/>}
      <details className="secure-box password-change">
        <summary>
          <LockKeyhole /> Изменить пароль
        </summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget,
              d = new FormData(form),
              password = String(d.get('password')),
              next = String(d.get('new'))
            if (next !== d.get('repeat')) return toast('Пароли не совпадают. Повторите пароль.')
            if (next === password) return toast('Новый пароль должен отличаться от текущего.')
            void run(async () => {
              const hint = await (
                await import('./cloud.ts')
              ).changePassword(String(d.get('email')), password, next)
              mask(hint)
              form.reset()
              form.closest('details')?.removeAttribute('open')
              load()
              toast('Пароль изменён. Другие сеансы завершены.')
            })
          }}
        >
          <p>Подтвердите текущий пароль. На других устройствах потребуется войти заново.</p>
          <Field title="Электронная почта">
            <input
              type="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              maxLength={240}
              required
            />
          </Field>
          <Field title="Текущий пароль">
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          {user.owner&&<button type="button" className="btn secondary" onClick={e=>{const form=e.currentTarget.form;if(!form)return;const value=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')+'!Az9';const a=form.elements.namedItem('new') as HTMLInputElement,b=form.elements.namedItem('repeat') as HTMLInputElement;a.value=value;b.value=value;a.type='text';void navigator.clipboard.writeText(value).then(()=>toast('Новый пароль скопирован. Сохраните его перед сменой.')).catch(()=>toast('Сохраните новый пароль из поля перед сменой.'))}}>Создать сложный пароль</button>}
          <Field title="Новый пароль">
            <input
              type="password"
              name="new"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          <Field title="Повторите пароль">
            <input
              type="password"
              name="repeat"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          <button className="btn primary" disabled={busy}>
            Изменить пароль
          </button>
        </form>
      </details>
      <details className="secure-box">
        <summary>
          <KeyRound /> {data?.word === false ? 'Задать кодовое слово' : 'Изменить кодовое слово'}
        </summary>
        <form className="stack" onSubmit={(e) => submit(e, true)}>
          <p>Укажите действующий резервный код. После смены фразы выдадим новый код взамен старого.</p>
          <Field title="Резервный код">
            <input required type="password" autoComplete="off" name="code" maxLength={60} />
          </Field>
          <Field title="Новое кодовое слово">
            <input
              required
              type="password"
              name="phrase"
              placeholder="От 5 символов"
              autoComplete="off"
              minLength={5}
              maxLength={128}
            />
          </Field>
          <button className="btn primary" disabled={busy}>
            Сохранить фразу
          </button>
        </form>
      </details>
      <details className="secure-box">
        <summary>
          <RefreshCw /> Новый резервный код
        </summary>
        <form className="stack" onSubmit={(e) => submit(e, false)}>
          <p>Старый код перестанет действовать. Подтвердите обновление кодовым словом.</p>
          <Field title="Кодовое слово">
            <input
              required
              name="phrase"
              autoComplete="off"
              type="password"
              minLength={5}
              maxLength={128}
            />
          </Field>
          <button disabled={busy} className="btn secondary">
            Выпустить новый код
          </button>
        </form>
      </details>
      <p>
        Для восстановления забытого пароля выйдите из аккаунта и выберите «Забыли пароль?». Если потеряли
        оба способа восстановления, напишите в поддержку.
      </p>
      {pagesBuild&&<button className="btn secondary full" onClick={()=>open({type:'supportReset'})}><KeyRound size={18}/> Сбросить пароль через поддержку</button>}
      <button className="text-button" onClick={() => open({ type: 'support' })}>
        Связаться с поддержкой
      </button>
    </div>
  )
}
type PrivacyData = { mode: string; mine?: string; photo: boolean }
export function Privacy() {
  const { pro, garage, go, run, open, toast, busy } = useApp()
  const [data, set] = useState<PrivacyData>()
  const [error, warn] = useState('')
  function load() {
    warn('')
    import('./cloud.ts')
      .then((c) => c.social<PrivacyData>('privacy'))
      .then(set)
      .catch((e) => warn(e.message))
  }
  useEffect(load, [])
  if (error)
    return (
      <p role="alert">
        {error}{' '}
        <button className="text-button" onClick={load}>
          Повторить
        </button>
      </p>
    )
  if (!data) return <p>Загружаем настройки…</p>
  return (
    <div className="stack options">
      <h3>
        Кто может мне писать <em>PRO</em>
      </h3>
      <div>
        {[
          ['all', 'Все участники'],
          ['known', 'Те, кому я уже писал'],
          ['none', 'Никто'],
        ].map(([mode, label]) => (
          <button
            key={mode}
            disabled={busy}
            aria-pressed={data.mode === mode}
            onClick={() =>
              pro
                ? run(async () => {
                    await (await import('./cloud.ts')).social('setPrivacy', { mode })
                    set({ ...data, mode })
                    toast('Настройки сохранены')
                  })
                : open({ type: 'pro', tier: 'Pro' })
            }
          >
            <MessageCircle size={17} />
            {label}
            {mode === data.mode && <Check size={17} />}
          </button>
        ))}
      </div>
      <small>Настройка доступна с Pro. Заблокировать собеседника в переписке можно бесплатно.</small>
      <h3>Фото в сообществе</h3>
      {data.mine && (garage.profile?.avatar || data.photo) ? (
        <>
          <p>
            {data.photo
              ? 'Участники видят фото в профиле, поиске, постах и комментариях.'
              : 'Можно показать фото профиля всем участникам сообщества.'}
          </p>
          <a className="text-button" href={legal('sharing')} target="_blank" rel="noreferrer">
            Условия публикации фото
          </a>
          <button
            disabled={busy}
            className="btn secondary"
            onClick={() =>
              run(async () => {
                await (
                  await import('./cloud.ts')
                ).social('picture', { photo: data.photo ? null : garage.profile?.avatar, share: 'yes' })
                set({ ...data, photo: !data.photo })
                toast(data.photo ? 'Фото скрыто' : 'Фото опубликовано')
              })
            }
          >
            {data.photo ? <ShieldOff /> : <UsersRound />}
            {data.photo ? 'Скрыть фото' : 'Разрешаю показывать фото'}
          </button>
        </>
      ) : (
        <button
          className="btn secondary"
          onClick={() => (data.mine ? open({ type: 'editProfile', editing: true }) : go('community'))}
        >
          {data.mine ? 'Добавить фото' : 'Создать публичный профиль'}
        </button>
      )}
    </div>
  )
}
