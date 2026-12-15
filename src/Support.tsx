import { Headphones, Mail, Send } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
export function Contacts() {
  return (
    <div className="contacts">
      <a href="https://t.me/AutoZar1xAdminBot?start=support" target="_blank" rel="noopener noreferrer">
        <Send size={17} />
        Написать в Telegram
      </a>
      <a href="mailto:vag.feature.avito@gmail.com">
        <Mail size={17} />
        vag.feature.avito@gmail.com
      </a>
    </div>
  )
}
export function Support() {
  return (
    <aside className="support-box">
      <strong>Поддержка AutoZar1x</strong>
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
