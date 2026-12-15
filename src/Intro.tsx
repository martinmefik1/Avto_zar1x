import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Captions, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { Help } from './Support.tsx'
import { mediaRoot } from './runtime.ts'
import { logoPath } from './Welcome.tsx'
import './intro.css'
import russian from '../public/intro/ru.vtt?raw'

// WebKit can deliver cuechange before the player has attached its listener.
// Keep the custom captions in sync even after seeking or resuming a tab.
function seconds(timestamp: string) {
  return timestamp.split(':').reduce((total, part) => total * 60 + Number(part), 0)
}
const cues = russian
  .trim()
  .split(/\r?\n\r?\n/)
  .slice(1)
  .map((block) => {
    const [stamp, ...lines] = block.split(/\r?\n/)
    const [start, end] = stamp.split(' --> ').map(seconds)
    return { start, end, text: lines.join(' ') }
  })

const mark = 'autozar1x-intro-v2'
export function firstWatch() {
  if (location.hash === '#intro') return true
  if (location.search.includes('payment=')) return false
  try {
    return (
      !localStorage.getItem(mark) &&
      !localStorage.getItem('autozar1x-guest-v1') &&
      !sessionStorage.getItem('az1-auth-v1') &&
      !localStorage.getItem('az1-auth-v1')
    )
  } catch {
    return false
  }
}

function time(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

export function Intro({ replay, finish }: { replay: boolean; finish: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLDialogElement>(null)
  // Keep the profile, current page and any search filters in place during replay.
  useLayoutEffect(() => {
    const dialog = overlay.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const [cut] = useState(() => (matchMedia('(orientation: portrait)').matches ? 'v' : 'h'))
  const [blocked, setBlocked] = useState(
    () => !replay && matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [muted, setMuted] = useState(!replay)
  const [captions, setCaptions] = useState(!replay)
  const [now, setNow] = useState(0)
  const subtitle = cues.find((cue) => now >= cue.start && now < cue.end)?.text
  const [duration, setDuration] = useState(60)
  const [failed, setFailed] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const path = mediaRoot + 'intro/road-' + cut
  const retry = useRef<() => void>(() => {})
  const wantsPlay = useRef(!blocked)
  const [light, setLight] = useState(false)

  function play(el: HTMLVideoElement) {
    wantsPlay.current = true
    const source = el.src
    void el.play().catch((e) => {
      if (e.name !== 'AbortError' && source === el.src && !el.error) {
        wantsPlay.current = false
        setBlocked(true)
        setWaiting(false)
      }
    })
  }
  function toggle() {
    const el = ref.current
    if (!el) return
    if (el.paused || blocked) play(el)
    else {
      wantsPlay.current = false
      el.pause()
    }
  }
  function sound() {
    const el = ref.current
    if (!el) return
    el.muted = !muted
    if (muted && el.currentTime < 3.8 && el.readyState) el.currentTime = 0
    setMuted(!muted)
    if (muted && el.paused) play(el)
  }
  useLayoutEffect(() => {
    try {
      localStorage.setItem(mark, '1')
    } catch {
      /* Replay remains available for this visit. */
    }
    const el = ref.current!
    // Give WebKit a direct, seekable, lower bitrate H.264 Baseline source.
    let attempted = false
    let resumeAt = 0
    let lastTime = 0
    let lastProgress = performance.now()
    const progress = () => {
      lastTime = el.currentTime
      lastProgress = performance.now()
    }
    const switchSource = (lite: boolean) => {
      attempted = lite
      setFailed(false)
      setLight(lite)
      setWaiting(wantsPlay.current)
      resumeAt = lite ? el.currentTime : 0
      el.src = path + (lite ? '-lite.mp4' : '.mp4')
      progress()
      if (wantsPlay.current && !document.hidden) play(el)
      else setBlocked(true)
    }
    const fallback = () => {
      if (!attempted) {
        switchSource(true)
        return
      }
      el.pause()
      wantsPlay.current = false
      setWaiting(false)
      setFailed(true)
    }
    const restore = () => {
      if (resumeAt > 0 && resumeAt < el.duration) el.currentTime = resumeAt
      progress()
    }
    // Some mobile networks leave the player waiting indefinitely without firing error.
    const watchdog = window.setInterval(() => {
      if (
        !wantsPlay.current ||
        document.hidden ||
        el.ended ||
        Math.abs(el.currentTime - lastTime) > 0.05
      ) {
        progress()
      } else if (performance.now() - lastProgress > (attempted ? 16000 : 7000)) {
        fallback()
      }
    }, 750)
    retry.current = () => {
      wantsPlay.current = true
      setBlocked(false)
      switchSource(false)
    }
    el.addEventListener('error', fallback)
    el.addEventListener('loadedmetadata', restore)
    el.addEventListener('play', progress)
    // WebKit can stall just after the first frame despite having the entire
    // clip buffered. Seek once before the narration starts to restart decoding.
    let retried = false
    let startupTimer: number | undefined
    const checkStartup = () => {
      const position = el.currentTime
      if (retried || position >= cues[0].start) return
      window.clearTimeout(startupTimer)
      startupTimer = window.setTimeout(() => {
        if (
          !el.paused &&
          !el.seeking &&
          !document.hidden &&
          el.currentTime === position &&
          el.readyState === HTMLMediaElement.HAVE_CURRENT_DATA &&
          el.buffered.length &&
          el.buffered.start(0) === 0 &&
          el.buffered.end(0) > 1
        ) {
          retried = true
          el.currentTime = 0
        }
      }, 450)
    }
    const pauseOnHide = () => {
      if (document.hidden) {
        wantsPlay.current = false
        el.pause()
        setBlocked(true)
      }
    }
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !replay) finish()
      else if (
        event.key === ' ' &&
        !(event.target instanceof HTMLButtonElement || event.target instanceof HTMLInputElement)
      ) {
        event.preventDefault()
        toggle()
      }
    }
    document.addEventListener('visibilitychange', pauseOnHide)
    window.addEventListener('keydown', keys)
    el.addEventListener('waiting', checkStartup)
    el.addEventListener('stalled', checkStartup)
    if (el.error) fallback()
    else if (!blocked) play(el)
    return () => {
      window.clearInterval(watchdog)
      el.removeEventListener('error', fallback)
      el.removeEventListener('loadedmetadata', restore)
      el.removeEventListener('play', progress)
      window.clearTimeout(startupTimer)
      el.removeEventListener('waiting', checkStartup)
      el.removeEventListener('stalled', checkStartup)
      window.removeEventListener('keydown', keys)
      document.removeEventListener('visibilitychange', pauseOnHide)
      el.pause()
    }
  }, [])
  const Screen = replay ? 'section' : 'main'
  const player = (
    <Screen className="intro" aria-label="Знакомство с AutoZar1x">
      <video
        ref={ref}
        className="intro-film"
        src={path + '.mp4'}
        poster={path + '.webp'}
        playsInline
        muted={muted}
        preload="metadata"
        disablePictureInPicture
        aria-label="Как AutoZar1x помогает вести журнал, учитывать расходы и планировать обслуживание"
        onPlaying={() => {
          setBlocked(false)
          setWaiting(false)
        }}
        onWaiting={() => setWaiting(true)}
        onCanPlay={() => setWaiting(false)}
        onPause={() => {
          if (ref.current?.paused) setBlocked(true)
        }}
        onEnded={finish}
        onClick={toggle}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration)
        }}
        onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
      >
        <track kind="captions" src={mediaRoot + 'intro/ru.vtt'} label="Русский" srcLang="ru" />
      </video>
      <div className="intro-top">
        <span className="intro-sign">
          <svg viewBox="0 0 47 34" width="31" aria-hidden="true">
            <path fill="currentColor" d={logoPath} />
          </svg>{' '}
          AutoZar1x
        </span>
        <Help />
        <button className="intro-skip" onClick={finish}>
          {replay ? 'Закрыть' : 'Пропустить'} <ArrowRight size={17} />
        </button>
      </div>
      {now >= 51.8 && (
        <a
          className="film-channel"
          href="https://youtube.com/@zarix_pro?si=jyfzdo8BPskD7wIH"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="YouTube @zarix_pro"
          onClick={() => ref.current?.pause()}
        />
      )}
      {failed ? (
        <div className="intro-error" role="status">
          <p>Видео не загрузилось. Проверьте подключение и повторите попытку.</p>
          <button className="btn primary" onClick={() => retry.current()}>
            Загрузить снова
          </button>
          <a className="text-button" href={path + '-lite.mp4'} target="_blank" rel="noopener noreferrer">
            Открыть MP4 отдельно
          </a>
          <button className="btn secondary" onClick={finish}>
            {replay ? 'Вернуться' : 'Перейти на сайт'}
          </button>
        </div>
      ) : (
        <>
          {blocked && (
            <button className="intro-play" onClick={toggle} aria-label="Продолжить просмотр">
              <Play size={29} fill="currentColor" />
            </button>
          )}
          <div className="intro-controls">
            {captions && subtitle && (
              <div className="intro-cue">
                <span>{subtitle}</span>
              </div>
            )}
            {waiting && !blocked && (
              <span className="intro-loading" role="status">
                {light ? 'Загружаем лёгкую версию…' : 'Загружаем видео…'}
              </span>
            )}
            <input
              type="range"
              min="0"
              max={duration}
              step="0.05"
              value={now}
              onChange={(event) => {
                const val = Number(event.currentTarget.value)
                if (ref.current) {
                  ref.current.currentTime = val
                  setNow(val)
                }
              }}
              aria-label="Перемотка видео"
              aria-valuetext={time(now)}
              style={{
                background:
                  'linear-gradient(to right, var(--lime) ' +
                  (100 * now) / duration +
                  '%, #494d51 0) center / 100% 4px no-repeat',
              }}
            />
            <div className="intro-buttons">
              <button onClick={toggle} aria-label={blocked ? 'Воспроизвести' : 'Пауза'}>
                {blocked ? (
                  <Play size={20} fill="currentColor" />
                ) : (
                  <Pause size={20} fill="currentColor" />
                )}
              </button>
              <button
                className={'intro-audio' + (muted ? ' quiet' : '')}
                onClick={sound}
                aria-label={muted ? 'Включить звук' : 'Выключить звук'}
              >
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}{' '}
                {muted ? 'Включить звук' : 'Со звуком'}
              </button>
              <time>
                {time(now)} <span>/ {time(Math.round(duration))}</span>
              </time>
              <button
                onClick={() => setCaptions(!captions)}
                aria-label="Субтитры"
                aria-pressed={captions}
              >
                <Captions size={23} />
              </button>
            </div>
          </div>
        </>
      )}
    </Screen>
  )
  if (!replay) return player
  return (
    <dialog
      className="intro-overlay"
      ref={overlay}
      aria-label="Видео о проекте"
      onCancel={(event) => {
        event.preventDefault()
        finish()
      }}
    >
      {player}
    </dialog>
  )
}
