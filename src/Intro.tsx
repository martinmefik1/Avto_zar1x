import { useLayoutEffect, useRef, useState, useEffect } from 'react'
import {
  ArrowRight,
  ChartNoAxesCombined,
  BellRing,
  ClipboardCheck,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Help } from './Support.tsx'
import { mediaRoot } from './runtime.ts'
import './intro.css'
import { GlobalBanner } from './GlobalBanner.tsx'
const mark = 'autozar1x-intro-v3'
export function firstWatch() {
  if (location.hash === '#intro') return true
  try {
    return (
      !location.hash &&
      !location.search.includes('payment=') &&
      !localStorage.getItem(mark) &&
      !localStorage.getItem('autozar1x-guest-v1') &&
      !localStorage.getItem('az1-auth-v1') &&
      !sessionStorage.getItem('az1-auth-v1') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      document.documentElement.dataset.motion !== 'off'
    )
  } catch {
    return false
  }
}
export function Intro({ replay, finish }: { replay: boolean; finish: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const sheet = useRef<HTMLDialogElement>(null)
  const [silent, mute] = useState(!replay)
  const [idle, pause] = useState(false)
  const [failed, fail] = useState(false)
  const [elapsed, time] = useState(0)
  const close = () => {
    try {
      localStorage.setItem(mark, '1')
    } catch {}
    finish()
  }
  useLayoutEffect(() => {
    const el = sheet.current!
    el.showModal()
    el.focus({ preventScroll: true })
    const v = ref.current!
    v.muted = !replay
    v.play().catch(() => {
      v.muted = true
      mute(true)
      v.play().catch(() => pause(true))
    })
    return () => {
      el.close()
    }
  }, [replay])
  useEffect(() => {
    if (idle || failed) return
    let last = ref.current?.currentTime || 0,
      at = performance.now()
    const t = setInterval(() => {
      const now = ref.current?.currentTime || 0
      if (now > last || document.hidden) {
        last = now
        at = performance.now()
      } else if (performance.now() - at >= 6000) fail(true)
    }, 500)
    return () => clearInterval(t)
  }, [idle, failed])
  // Use the media clock so pauses, scrubbing and browser buffering stop the graphics too.
  useEffect(() => {
    if (failed) return
    let frame = 0
    const f = () => {
      const v = ref.current,
        el = sheet.current
      if (!v || !el) return
      const t = v.currentTime
      for (const [i, start] of [1.68, 4.38, 4.78, 6.08, 7.38, 8.69].entries()) {
        const x = Math.min(1, Math.max(0, (t - start) / (i === 1 ? 0.79 : 0.62)))
        el.style.setProperty('--s' + i, String(1 - (1 - x) ** 3))
      }
      frame = requestAnimationFrame(f)
    }
    f()
    return () => cancelAnimationFrame(frame)
  }, [failed])
  function sound() {
    const v = ref.current!
    if (!v) return
    if (silent || idle) {
      v.muted = false
      if (v.currentTime > 1.3) v.currentTime = 0
      v.play().catch(() => pause(true))
      mute(false)
    } else {
      v.muted = true
      mute(true)
    }
  }
  return (
    <dialog
      className="signal"
      ref={sheet}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label="Заставка AutoZar1x"
    >
      <GlobalBanner inline />
      <div className="signal-top">
        <Help />
        <button onClick={close}>
          {replay ? 'Закрыть' : 'Пропустить'} <ArrowRight size={17} />
        </button>
      </div>
      {failed ? (
        <img className="signal-film" src={mediaRoot + 'intro/signal.webp'} alt="AutoZar1x" />
      ) : (
        <video
          className="signal-film"
          ref={ref}
          muted={silent}
          playsInline
          preload="auto"
          src={mediaRoot + 'intro/launch.mp4'}
          onPlaying={() => pause(false)}
          onPause={() => pause(true)}
          onTimeUpdate={(e) => time(e.currentTarget.currentTime)}
          onError={() => fail(true)}
          onEnded={close}
          aria-label="Объёмный логотип AutoZar1x со звуковым оформлением"
        />
      )}
      {!failed && (
        <>
          <div className="signal-caption">
            Новая культура
            <br />
            <em>учёта расходов на авто</em>
          </div>
          <div className="signal-list">
            <div>
              <ChartNoAxesCombined />
              <b>Расходы по категориям</b>
            </div>
            <div>
              <BellRing />
              <b>Напоминания о ТО</b>
            </div>
            <div>
              <ClipboardCheck />
              <b>Проверка сметы СТО</b>
              <small>PRO</small>
            </div>
          </div>
        </>
      )}
      <div className="signal-sound">
        {failed ? (
          <button onClick={close}>
            Открыть AutoZar1x <ArrowRight size={18} />
          </button>
        ) : (
          <button onClick={sound}>
            {idle ? <Play /> : silent ? <VolumeX /> : <Volume2 />}
            {idle ? 'Смотреть со звуком' : silent ? 'Включить звук' : 'Выключить звук'}
          </button>
        )}
      </div>
      <div className="film-line" style={{ transform: 'scaleX(' + Math.min(1, elapsed / 10) + ')' }} />
    </dialog>
  )
}
