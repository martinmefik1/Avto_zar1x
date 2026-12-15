import { Play, Plus, CirclePlay } from 'lucide-react'
import { useApp } from './context.ts'

export const logoPath = 'M10 1h37l-4 8-24 16h20l-4 8H1l4-8L29 9H6zM6 13h13l-9 6H3z'

function Dial() {
  return (
    <svg className="welcome-dial" viewBox="0 0 240 196" aria-hidden="true">
      <defs>
        <radialGradient id="dial-face">
          <stop stopColor="#22282a" />
          <stop offset="1" stopColor="#121417" />
        </radialGradient>
        <linearGradient id="dial-ring" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#484f52" />
          <stop offset="1" stopColor="#1b1e20" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M38 184a104 104 0 1 1 164 0" fill="none" stroke="url(#dial-ring)" />
      {Array.from({ length: 61 }, (_, i) => (
        <path
          key={i}
          d={i % 5 ? 'M120 25v8' : 'M120 24v16'}
          transform={'rotate(' + (i * 4.25 - 127.5) + ' 120 120)'}
          stroke={i > 43 ? '#41464b' : 'currentColor'}
          strokeWidth={i % 5 ? 2 : 3.5}
        />
      ))}
      <circle cx="120" cy="120" r="65" fill="url(#dial-face)" stroke="url(#dial-ring)" />
      <path d={logoPath} transform="translate(84 94) scale(1.52)" fill="currentColor" />
    </svg>
  )
}

export function AboutVideo() {
  const { busy, watchIntro } = useApp()
  return (
    <button className="replay-intro" disabled={busy} onClick={watchIntro} aria-haspopup="dialog">
      <CirclePlay size={16} />О проекте · 0:45
    </button>
  )
}

export function Welcome({ startDemo }: { startDemo: () => void }) {
  const { newCar, busy } = useApp()
  return (
    <section className="welcome" aria-labelledby="welcome-title">
      <Dial />
      <h1 id="welcome-title">Ваш автоассистент</h1>
      <p>Ведите журнал расходов, следите за пробегом и планируйте ТО.</p>
      <div className="actions">
        <button className="btn primary" onClick={newCar} disabled={busy}>
          <Plus size={20} />
          Добавить свой автомобиль
        </button>
        <button className="btn secondary" onClick={startDemo} disabled={busy}>
          <Play size={17} />
          Демо-режим
        </button>
      </div>
      <AboutVideo />
    </section>
  )
}
