import { useEffect, useRef, useState } from 'react'
import { ScanLine, ImagePlus, Camera, X, Check } from './BrandIcons.tsx'
import { fiscalQR, type Receipt } from '../shared/receipt.ts'
import { useApp, money, showDate } from './context.ts'
import { pagesBuild } from './runtime.ts'

export function Scanner({
  auto,
  apply,
  exclude,
  clear,
  linked,
}: {
  auto?: boolean
  apply: (r: Receipt) => void
  exclude?: string
  linked?: string
  clear: () => void
}) {
  const { pro, day, garage, car, toast, open } = useApp()
  const [expanded, set] = useState(!!auto && pro)
  const [live, camera] = useState(false)
  const [waiting, wait] = useState(false)
  const [note, say] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const mounted = useRef(true)
  const verified = async () => {
    if (pagesBuild) await (await import('./cloud.ts')).requirePro()
  }
  async function processImage(image: CanvasImageSource, w: number, h: number, limit: number) {
    const ratio = Math.min(1, limit / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * ratio))
    canvas.height = Math.max(1, Math.round(h * ratio))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const decode = (await import('jsqr')).default
    return decode(data, width, height, { inversionAttempts: 'attemptBoth' })?.data
  }
  async function accept(value: string) {
    const r = await fiscalQR(value, day)
    if (!mounted.current) return
    const other = [car, ...garage.cars].find((c) =>
      c.entries.some((e) => e.receipt === r.id && e.id !== exclude),
    )
    if (other) throw Error('Этот чек уже учтён в журнале «' + other.name + '».')
    apply(r)
    toast('Чек распознан · ' + money(r.cost) + ' · ' + showDate(r.date, true))
    set(false)
  }
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!live) return
    let stream: MediaStream | undefined,
      stop = false,
      timer = 0
    function release() {
      stream?.getTracks().forEach((t) => t.stop())
    }
    async function read() {
      const el = video.current
      if (stop || !el) return
      try {
        const value =
          el.readyState >= 2 && el.videoWidth
            ? await processImage(el, el.videoWidth, el.videoHeight, 860)
            : null
        if (stop) return
        if (value) {
          camera(false)
          release()
          await accept(value)
          return
        }
        timer = window.setTimeout(read, 280)
      } catch (e) {
        if (!stop && mounted.current) {
          say(e instanceof Error ? e.message : 'Попробуйте фото чека.')
          camera(false)
        }
      }
    }
    async function start() {
      try {
        await verified()
        if (stop) return
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
          audio: false,
        })
        if (stop || !video.current) {
          release()
          return
        }
        video.current.srcObject = stream
        await video.current.play()
        void read()
      } catch {
        if (!stop) {
          camera(false)
          say('Камера недоступна. Разрешите доступ или выберите снимок.')
        }
      }
    }
    void start()
    return () => {
      stop = true
      clearTimeout(timer)
      release()
    }
  }, [live])
  async function photo(file: File) {
    camera(false)
    wait(true)
    say('')
    try {
      if (file.size > 24 * 1024 * 1024) throw Error('Выберите снимок до 24 МБ.')
      await verified()
      const bitmap = await createImageBitmap(file)
      let value: string | undefined
      try {
        value = await processImage(bitmap, bitmap.width, bitmap.height, 1700)
      } finally {
        bitmap.close()
      }
      if (!value) throw Error('QR-код не найден. Обрежьте снимок вокруг кода и повторите.')
      await accept(value)
    } catch (e) {
      say(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : 'Не удалось открыть фото. Выберите JPEG или PNG.',
      )
    } finally {
      wait(false)
    }
  }
  return (
    <div className="qr-box">
      {linked ? (
        <div className="scan-state">
          <Check size={18} />
          Чек учтён в этой записи
          <button type="button" onClick={clear}>
            Отвязать
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="scan-state"
          aria-expanded={expanded}
          onClick={() => {
            if (!pro) return open({ type: 'pro', tier: 'Pro' })
            set(!expanded)
            camera(false)
            say('')
          }}
        >
          <ScanLine size={21} />
          Сканировать чек <em>PRO</em>
          {expanded && <X size={16} />}
        </button>
      )}
      {expanded && !linked && (
        <div className="stack">
          {live && (
            <div className="finder">
              <video ref={video} playsInline muted />
            </div>
          )}
          <div className="actions">
            <button
              type="button"
              className="btn secondary"
              disabled={waiting}
              onClick={() => {
                say('')
                camera(!live)
              }}
            >
              <Camera size={17} />
              {live ? 'Остановить' : 'Камера'}
            </button>
            <label className="btn secondary">
              <ImagePlus size={17} />
              {waiting ? 'Читаем…' : 'Загрузить фото'}
              <input
                type="file"
                aria-label="Фото чека"
                accept="image/*"
                hidden
                disabled={waiting}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void photo(f)
                }}
              />
            </label>
          </div>
          <small>
            Покажите QR-код кассового чека. Дата и сумма заполнятся автоматически. Снимок остаётся на
            устройстве.
          </small>
          {note && <p role="alert">{note}</p>}
        </div>
      )}
    </div>
  )
}
