import { useState, useEffect } from 'react'
import {
  Fuel,
  ArrowUpRight,
  ScanLine,
  ParkingCircle,
  Timer,
  Scale,
  MapPin,
  Trash2,
  Check,
} from 'lucide-react'
import { fmt } from './context.ts'
import { mediaRoot } from './runtime.ts'
type Park = { lat?: number; lon?: number; note: string; at: number; until?: number }
const parkKey = 'az-parking-v1'
function Parking() {
  const [spot, set] = useState<Park | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(parkKey) || 'null')
    } catch {
      return null
    }
  })
  const [text, note] = useState('')
  const [limit, duration] = useState('')
  const [position, pin] = useState<GeolocationCoordinates>()
  const [error, warn] = useState('')
  const [now, tick] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 15000)
    return () => clearInterval(t)
  }, [])
  function store(p: Park | null) {
    if (p) localStorage.setItem(parkKey, JSON.stringify(p))
    else localStorage.removeItem(parkKey)
    set(p)
    note('')
    pin(undefined)
    warn('')
    tick(Date.now())
  }
  return (
    <article className="card tool-tile">
      <ParkingCircle />
      <h2>Где я припарковался?</h2>
      {spot ? (
        <>
          <h3>{spot.note || 'Моя парковка'}</h3>
          <p>
            С {new Date(spot.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} ·{' '}
            {spot.until
              ? now >= spot.until
                ? 'Время истекло'
                : 'Осталось ' + Math.ceil((spot.until - now) / 60000) + ' мин'
              : 'Без ограничения'}
          </p>
          {spot.lat !== undefined && (
            <a
              href={'https://yandex.ru/maps/?pt=' + spot.lon + ',' + spot.lat + '&z=18'}
              className="btn primary"
              target="_blank"
              rel="noreferrer"
            >
              Показать на карте <ArrowUpRight size={17} />
            </a>
          )}
          <button className="text-button" onClick={() => store(null)}>
            <Trash2 size={16} />
            Завершить парковку
          </button>
        </>
      ) : (
        <>
          <p>
            Отметьте место на этом устройстве. Координаты передадутся Яндекс Картам только при открытии
            карты.
          </p>
          <input
            aria-label="Место парковки"
            value={text}
            onChange={(e) => note(e.target.value)}
            placeholder="Например, этаж −2, ряд С"
            maxLength={100}
          />
          <input
            aria-label="Минуты парковки"
            type="number"
            placeholder="Лимит в минутах, если есть"
            value={limit}
            min={1}
            max={10080}
            onChange={(e) => duration(e.target.value)}
          />
          <button
            className="text-button"
            onClick={() => {
              if (!navigator.geolocation) return warn('Геолокация недоступна. Укажите место вручную.')
              warn('Определяем координаты…')
              navigator.geolocation.getCurrentPosition(
                (p) => {
                  pin(p.coords)
                  warn('')
                },
                () => warn('Нет доступа к геолокации. Укажите место вручную.'),
                { timeout: 10000, enableHighAccuracy: true },
              )
            }}
          >
            {position ? <Check size={16} /> : <MapPin size={16} />}
            {position ? 'Координаты добавлены' : 'Добавить геопозицию'}
          </button>
          {error && <small>{error}</small>}
          <button
            className="btn secondary"
            disabled={(!text.trim() && !position) || (!!limit && (+limit < 1 || +limit > 10080))}
            onClick={() =>
              store({
                at: Date.now(),
                note: text.trim(),
                lat: position?.latitude,
                lon: position?.longitude,
                until: limit ? Date.now() + Number(limit) * 60000 : undefined,
              })
            }
          >
            Запомнить место
          </button>
        </>
      )}
    </article>
  )
}
function Calc({ kind }: { kind: 'fuel' | 'pressure' | 'time' }) {
  const [a, A] = useState(''),
    [b, B] = useState('')
  const [title, I, x, y] =
    kind === 'fuel'
      ? (['Реальный расход', Fuel, 'Пройдено, км', 'Залито, л'] as const)
      : kind === 'pressure'
        ? (['Давление в шинах', Scale, 'Давление, бар', ''] as const)
        : (['Время в пути', Timer, 'Расстояние, км', 'Средняя скорость, км/ч'] as const)
  const minutes = Math.round((+a * 60) / +b)
  const result =
    kind === 'fuel'
      ? fmt((+b * 100) / +a, 1) + ' л / 100 км'
      : kind === 'pressure'
        ? fmt(+a * 14.5038, 1) + ' PSI · ' + fmt(+a * 100, 1) + ' кПа'
        : Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин'
  return (
    <article className="card tool-tile">
      <I />
      <h2>{title}</h2>
      <p>
        {kind === 'fuel'
          ? 'Между двумя заправками до полного бака. Сложите литры с учётом последней заправки.'
          : kind === 'time'
            ? 'Приблизительно, без остановок и пробок.'
            : 'Перевод из бар в PSI и кПа. Нужное давление указано на табличке автомобиля.'}
      </p>
      <input
        type="number"
        inputMode="decimal"
        value={a}
        min="0"
        max="9999999"
        step="any"
        onChange={(e) => A(e.target.value)}
        aria-label={x}
        placeholder={x}
      />
      {y && (
        <input
          type="number"
          inputMode="decimal"
          value={b}
          min="0"
          step="any"
          onChange={(e) => B(e.target.value)}
          aria-label={y}
          placeholder={y}
        />
      )}
      <output>{+a > 0 && +a < 1e7 && (!y || (+b > 0 && +b < 1e7)) ? result : 'Введите данные'}</output>
    </article>
  )
}
export function Useful() {
  return (
    <div className="use-grid">
      <article className="card vag">
        <div>
          <div className="tool-author">
            <ScanLine size={17} /> Zar1x <span className="owner-mark">OWNER</span>
          </div>
          <h2>Диагностика VAG</h2>
          <p>
            По вопросам диагностики Volkswagen, Audi, Škoda и SEAT обращайтесь ко мне. Укажите модель,
            год и симптомы.
          </p>
          <a
            className="btn primary"
            href="https://t.me/AutoZar1xAdminBot?start=vag"
            target="_blank"
            rel="noreferrer"
          >
            Написать Zar1x <ArrowUpRight size={17} />
          </a>
        </div>
        <img src={mediaRoot + 'intro/studio.webp'} alt="" />
      </article>
      <Parking />
      <Calc kind="fuel" />
      <Calc kind="pressure" />
      <Calc kind="time" />
    </div>
  )
}
