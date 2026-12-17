import { Verified } from './Driver.tsx'
import { Store } from './context.ts'
import { mediaRoot, pagesBuild } from './runtime.ts'
import { Headphones, Mail, Send, ShieldAlert } from 'lucide-react'
import { useState, useRef, useEffect, useContext, type ReactNode } from 'react'
export function SupportIdentity({compact=false}:{compact?:boolean}){return <span className={'az-support-identity'+(compact?' compact':'')}><img src={mediaRoot+'support-avatar.webp'} alt="AutoZar1x — официальная поддержка"/><Verified size={compact?18:23}/></span>}
export function SupportWarning(){return <aside className="az-support-warning"><ShieldAlert size={23}/><div><b>Внимание!</b><p>Используйте только оригинальные ссылки поддержки на официальном сайте AutoZar1x. Не передавайте пароли, коды входа и данные банковских карт.</p></div></aside>}
export function SupportLink({children,className}:{children:ReactNode;className?:string}){
  const app=useContext(Store)
  const [busy,setBusy]=useState(false)
  const href='https://t.me/AutoZar1xAdminBot?start=support'
  return <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-busy={busy} onClick={async e=>{
    if(!pagesBuild||!app?.user)return
    e.preventDefault()
    if(busy)return
    setBusy(true)
    try{
      const data=await (await import('./cloud.ts')).social<{token:string}>('supportLink')
      if(!/^[a-f0-9]{32}$/.test(data.token))throw Error('Не удалось подтвердить профиль.')
      location.assign('https://t.me/AutoZar1xAdminBot?start=support_'+data.token)
    }catch{app.toast('Не удалось подтвердить ID. Войдите снова и повторите переход.')}finally{setBusy(false)}
  }}>{children}</a>
}
export function Contacts() {
  return (
    <div className="contacts">
      <SupportLink>
        <Send size={17} />
        Написать в Telegram
      </SupportLink>
      <a href="mailto:autozar1x.support@gmail.com">
        <Mail size={17} />
        autozar1x.support@gmail.com
      </a>
    </div>
  )
}
export function Support() {
  return (
    <aside className="support-box">
      <SupportIdentity/><strong>Официальная поддержка AutoZar1x</strong><SupportWarning/>
      <Contacts />
      <small>ИНН 500124268460</small>
    </aside>
  )
}
export function Help() {
  const [active, set] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!active) return
    function dismiss(e: Event) {
      if (!host.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [active])
  return (
    <div className="help" ref={host}>
      <button
        type="button"
        className="utility"
        aria-label="Поддержка"
        title="Поддержка"
        aria-expanded={active}
        onClick={() => set(!active)}
      >
        <Headphones size={20} />
      </button>
      {active && <Support />}
    </div>
  )
}
