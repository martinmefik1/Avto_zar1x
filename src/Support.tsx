import { Verified } from './Driver.tsx'
import { useApp } from './context.ts'
import { mediaRoot, pagesBuild } from './runtime.ts'
import { Headphones, Mail, Send, ShieldAlert } from './BrandIcons.tsx'
import { useState, useRef, useEffect, type ReactNode } from 'react'
export function SupportIdentity({compact=false}:{compact?:boolean}){return <span className={'az-support-identity'+(compact?' compact':'')}><img src={mediaRoot+'support-avatar.webp'} alt="AutoZar1x — официальная поддержка"/><Verified size={compact?18:23}/></span>}
export function SupportWarning(){return <aside className="az-support-warning"><ShieldAlert size={23}/><div><b>Внимание!</b><p>Используйте только оригинальные ссылки поддержки на официальном сайте AutoZar1x. Не передавайте пароли, коды входа и данные банковских карт.</p></div></aside>}
export function SupportLink({children,className}:{children:ReactNode;className?:string}){
  return <a className={className} href="https://t.me/AutoZar1xAdminBot?start=support" target="_blank" rel="noopener noreferrer">{children}</a>
}
export function Contacts({chat=true}:{chat?:boolean}={}) {
  const app=useApp()
  return (
    <div className="contacts">
      {chat&&(pagesBuild&&app?<a href='#support' onClick={e=>{e.preventDefault();if(app.user)app.go('support');else app.open({type:'auth'})}}><Send size={17}/>{app.user?'Написать в чат':'Войти в чат'}</a>:<SupportLink><Send size={17}/> Помощь со входом</SupportLink>)}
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
