import { useState, useEffect } from 'react'
import { CreatorMark, 
  Fuel,
  ArrowUpRight,
  ScanLine,
  ParkingCircle,
  Timer,
  Gauge,
  Wallet,
  BatteryCharging,
  Calculator,
  CircleDot,
  Milestone,
  MapPin,
  Trash2,
  Check,
 } from './BrandIcons.tsx'
import { fmt, money, useApp } from './context.ts'
import { mediaRoot, pagesBuild } from './runtime.ts'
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
function Calc({ kind }: { kind: 'fuel' | 'time' }) {
  const [a, A] = useState(''),
    [b, B] = useState('')
  const [title, I, x, y] =
    kind === 'fuel'
      ? (['Реальный расход', Fuel, 'Пройдено, км', 'Залито, л'] as const)
      : (['Время в пути', Timer, 'Расстояние, км', 'Средняя скорость, км/ч'] as const)
  const minutes = Math.round((+a * 60) / +b)
  const result =
    kind === 'fuel'
      ? fmt((+b * 100) / +a, 1) + ' л / 100 км'
      : Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин'
  return (
    <article className="card tool-tile">
      <I />
      <h2>{title}</h2>
      <p>
        {kind === 'fuel'
          ? 'Между двумя заправками до полного бака. Сложите литры с учётом последней заправки.'
          : 'Приблизительно, без остановок и пробок.'}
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
  const {open}=useApp()
  return (
    <div className="use-grid">
      <article className="card vag">
        <div>
          <div className="tool-author">
            <ScanLine size={17} />{' '}
            <a href={pagesBuild ? '#community/zar1x' : 'https://youtube.com/@zarix_pro'}>Zar1x</a>{' '}
            <span className="owner-mark az-owner-symbol" title="Создатель AutoZar1x" aria-label="Создатель AutoZar1x"><CreatorMark size={18}/></span>
          </div>
          <h2>Диагностика VAG</h2>
          <p>
            По вопросам диагностики Volkswagen, Audi, Škoda и SEAT обращайтесь ко мне. Укажите модель,
            год и симптомы.
          </p>
          <button type="button" className="btn primary" onClick={()=>open({type:'support',category:'vag'})}>Записаться на диагностику <ArrowUpRight size={17}/></button>
        </div>
        <img src={mediaRoot + 'vag.webp'} alt="Audi RS 6" />
      </article>
      <Parking />
      <Calc kind="fuel" />
      <Pressure />
      <Calc kind="time" />
      {tools.map((t) => (
        <Tool key={t.title} spec={t} />
      ))}
    </div>
  )
}

const axles = ['Норма спереди', 'Норма сзади']
const wheels = ['Переднее левое', 'Переднее правое', 'Заднее левое', 'Заднее правое']
function Pressure() {
  const [bars, update] = useState(['', '', '', '', '', ''])
  const values = bars.map((x) => (+x > 0 && +x <= 15 ? Number(x) : NaN))
  const delta = (i: number) => fmt(Math.abs(values[i] - values[i + 1]), 2) + ' бар'
  return (
    <article className="card tool-tile pressure">
      <Gauge />
      <h2>Давление в шинах</h2>
      <p>Замерьте на холодных шинах, в барах. Норму для каждой оси возьмите с таблички автомобиля.</p>
      <div className="wheel-grid">
        {[...axles, ...wheels].map((label, i) => {
          const bar = values[i],
            diff = bar - values[i < 4 ? 0 : 1]
          return (
            <label key={label}>
              {label}
              <input
                aria-label={label}
                type="number"
                step="0.01"
                min="0.01"
                max="15"
                inputMode="decimal"
                value={bars[i]}
                onChange={(e) => update(bars.map((v, j) => (j === i ? e.target.value : v)))}
                placeholder="бар"
              />
              {i >= 2 && Number.isFinite(bar) && (
                <>
                  {Number.isFinite(diff) && (
                    <b className={Math.abs(diff) >= 0.005 ? 'amber' : 'lime'}>
                      {Math.abs(diff) < 0.005
                        ? 'По норме'
                        : (diff > 0 ? '+' : '') + fmt(diff, 2) + ' бар'}
                    </b>
                  )}
                  <small>
                    {fmt(bar * 14.5038, 1)} PSI · {fmt(bar * 100)} кПа
                  </small>
                </>
              )}
            </label>
          )
        })}
      </div>
      <output>
        <span>Разница слева и справа</span>
        <div>
          Спереди <b>{Number.isFinite(values[2] + values[3]) ? delta(2) : '—'}</b>
        </div>
        <div>
          Сзади <b>{Number.isFinite(values[4] + values[5]) ? delta(4) : '—'}</b>
        </div>
      </output>
      <button className="text-button" onClick={() => update(bars.map(() => ''))}>
        Сбросить замеры
      </button>
    </article>
  )
}
type Spec = {
  title: string
  icon: typeof Gauge
  note: string
  fields: [string, number, number, number?][]
  result: (n: number[]) => string
}
const tools: Spec[] = [
  {
    title: 'Запас хода',
    icon: Milestone,
    note: 'Сколько можно проехать до резерва при текущем расходе.',
    fields: [
      ['Остаток в баке, л', 0, 500],
      ['Расход, л / 100 км', 0.1, 150],
      ['Оставить в запасе, л', 0, 500, 0],
    ],
    result: ([v, c, r]) =>
      v <= r ? 'Остался только резерв' : fmt(Math.floor(((v - r) * 100) / c)) + ' км',
  },
  {
    title: 'Разделить расходы',
    icon: Wallet,
    note: 'Поровну между всеми участниками поездки, включая водителя.',
    fields: [
      ['Топливо, ₽', 0, 1e7],
      ['Платные дороги, ₽', 0, 1e7, 0],
      ['Парковка, ₽', 0, 1e7, 0],
      ['Человек', 1, 100],
    ],
    result: ([f, t, p, n]) =>
      Number.isInteger(n) ? money((f + t + p) / n) + ' с человека' : 'Укажите целое число людей',
  },
  {
    title: 'Автокредит',
    icon: Calculator,
    note: 'Ориентировочный аннуитетный платёж без комиссий и страховки.',
    fields: [
      ['Сумма кредита, ₽', 1, 1e9],
      ['Ставка, % годовых', 0, 100],
      ['Срок, мес.', 1, 360],
    ],
    result: ([s, p, n]) => {
      const r = p / 1200,
        m = r ? (s * r) / (1 - (1 + r) ** -n) : s / n
      return Number.isInteger(n)
        ? money(Math.round(m)) + ' в месяц · переплата ' + money(Math.round(m * n - s))
        : 'Укажите целое число месяцев'
    },
  },
  {
    title: 'Размер колеса',
    icon: CircleDot,
    note: 'Пример маркировки 205/55 R16. Допустимые размеры уточните в инструкции автомобиля.',
    fields: [
      ['Ширина шины, мм', 75, 500],
      ['Профиль, %', 10, 100],
      ['Обод, дюймы', 8, 30],
    ],
    result: ([w, h, r]) => {
      const d = r * 25.4 + w * h * 0.02
      return 'Диаметр ' + fmt(d, 1) + ' мм · ' + fmt(1e6 / (d * Math.PI)) + ' об/км'
    },
  },
  {
    title: 'Зарядка электромобиля',
    icon: BatteryCharging,
    note: 'Оценка стоимости по полезной ёмкости батареи и потерям при зарядке.',
    fields: [
      ['Ёмкость, кВт·ч', 1, 500],
      ['Сейчас, %', 0, 100],
      ['Цель, %', 1, 100],
      ['Тариф, ₽ / кВт·ч', 0, 5000],
      ['Потери, %', 0, 50, 10],
    ],
    result: ([k, a, b, t, l]) => {
      const energy = (k * (b - a)) / (100 - l)
      return b <= a ? 'Цель уже достигнута' : fmt(energy, 1) + ' кВт·ч · ' + money(energy * t)
    },
  },
]
function Tool({ spec }: { spec: Spec }) {
  const { title, icon: Icon, note, fields, result } = spec
  const [v, set] = useState(fields.map((f) => String(f[3] ?? '')))
  const valid = fields.every(([, low, high], i) => v[i] !== '' && +v[i] >= low && +v[i] <= high)
  return (
    <article className="card tool-tile tool-calc">
      <Icon />
      <h2>{title}</h2>
      <p>{note}</p>
      {fields.map(([name, low, high], i) => (
        <label key={name}>
          {name}
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min={low}
            max={high}
            value={v[i]}
            onChange={(e) => set(v.map((x, j) => (i === j ? e.target.value : x)))}
          />
        </label>
      ))}
      <output>
        {valid ? result(v.map(Number)) : v.every(Boolean) ? 'Проверьте значения' : 'Введите данные'}
      </output>
    </article>
  )
}
