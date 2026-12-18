import { paintLabel } from './paints.ts'
import { useEffect, useId, useState, useRef } from 'react'
import { Check, ChevronDown, Search } from './BrandIcons.tsx'
import { Field } from './EntryForm.tsx'
import { catalog, exact, matches, media, type Makes } from './catalog.ts'
import { type Car, type CatalogMedia } from '../shared/model.ts'
import { mediaRoot } from './runtime.ts'
import { useApp } from './context.ts'

function Suggest({
  label,
  name,
  items,
  query,
  change,
  placeholder,
  disabled = false,
}: {
  label: string
  name: string
  items: string[]
  query: string
  change: (v: string) => void
  placeholder: string
  disabled?: boolean
}) {
  const id = useId()
  const [expanded, show] = useState(false)
  const [active, setActive] = useState(0)
  const choices = matches(items, query)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (expanded) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, expanded])
  function choose(v: string) {
    change(v)
    show(false)
    setActive(0)
  }
  return (
    <div
      className="field suggest"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
    >
      <span>
        <label htmlFor={id}>{label}</label>
      </span>
      <div className="search-box">
        <input
          id={id}
          name={name}
          value={query}
          placeholder={placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={id + '-options'}
          aria-activedescendant={expanded && choices[active] ? id + '-' + active : undefined}
          autoComplete="off"
          required
          disabled={disabled}
          autoCapitalize="off"
          spellCheck={false}
          onFocus={(e) => {
            e.currentTarget.select()
            show(true)
          }}
          onClick={() => show(true)}
          onChange={(e) => {
            change(e.target.value)
            setActive(0)
            show(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && expanded) {
              e.preventDefault()
              e.stopPropagation()
              show(false)
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              show(true)
              setActive(
                Math.max(0, Math.min(choices.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1))),
              )
            }
            if (e.key === 'Enter' && expanded) {
              e.preventDefault()
              if (choices[active]) choose(choices[active])
            }
          }}
        />
        {query ? <ChevronDown size={17} /> : <Search size={16} />}
      </div>
      {expanded && (
        <div
          className="suggest-options"
          id={id + '-options'}
          ref={list}
          role="listbox"
          aria-label={label}
        >
          {choices.length === 0 && <small>Совпадений нет. Можно ввести вручную.</small>}
          {choices.map((item, i) => (
            <button
              type="button"
              tabIndex={-1}
              role="option"
              key={item}
              id={id + '-' + i}
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(item)}
            >
              {item}
              {query === item && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CatalogPhoto({
  image,
  base,
  alt,
  onFallback,
}: {
  image?: string
  base?: string
  alt: string
  onFallback?: (failed: boolean) => void
}) {
  const [broken, setBroken] = useState<string[]>([])
  const src = [image, base].find((s) => s && !broken.includes(s))
  if (!src)
    return onFallback ? null : <img className="catalog-img" alt={alt} src={mediaRoot + 'cover.webp'} />
  return (
    <img
      className="catalog-img"
      referrerPolicy="no-referrer"
      alt={alt}
      src={src}
      onLoad={() => onFallback?.(src !== image)}
      onError={() => {
        setBroken((v) => [...v, src])
        onFallback?.(true)
      }}
    />
  )
}

export function usePicker(car?: Car, personal?: string) {
  const { day } = useApp()
  const maxYear = Number(day.slice(0, 4)) + 1
  const [makes, setMakes] = useState<Makes>({})
  const [failed, setFailed] = useState(false)
  const [manual, setManual] = useState(Boolean(car && !car.make))
  const [makeText, makeQuery] = useState(car?.make ?? '')
  const [modelText, modelQuery] = useState(car?.model ?? '')
  const [generation, setGen] = useState(car?.generation || '')
  const [year, setYear] = useState(car?.year?.toString() || '')
  const [color, setColor] = useState(car?.color || '')
  const [source, setSource] = useState<CatalogMedia>({ colors: [], image: car?.baseImage })
  const [loading, pending] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [manualName, setName] = useState(car?.name || '')
  useEffect(() => {
    catalog()
      .then(setMakes)
      .catch(() => {
        setFailed(true)
        setManual(true)
      })
  }, [])
  const brands = Object.keys(makes)
  const make = exact(brands, makeText)
  const models = make ? Object.keys(makes[make]) : []
  const model = exact(models, modelText)
  const gens = make && model ? makes[make][model] : []
  const inYear =
    year.length === 4 ? gens.filter(([, a, b]) => +year >= a && +year <= (b || maxYear)) : []
  const selected =
    gens.find(([name]) => name === generation) ?? (inYear.length === 1 ? inYear[0] : undefined)
  const valid = selected && +year >= selected[1] && +year <= (selected[2] || maxYear)
  const lookupYear = selected
    ? valid
      ? +year
      : Math.floor((selected[1] + (selected[2] || maxYear - 1)) / 2)
    : 0
  const unchanged = Boolean(
    car &&
    car.make === make &&
    car.model === model &&
    selected?.[0] === car.generation &&
    car.year === Number(year),
  )
  function clear() {
    setColor('')
    setFallback(false)
    setSource({ colors: [] })
    setUnavailable(false)
  }
  useEffect(() => {
    if (!selected || manual || !lookupYear || (year.length === 4 && !valid)) {
      pending(false)
      return
    }
    const controller = new AbortController()
    let current = true
    setUnavailable(false)
    pending(true)
    const timer = setTimeout(() => {
      media(make, model, lookupYear, selected, controller.signal)
        .then((data) => {
          if (current) setSource(data)
        })
        .catch(() => {
          if (current) setUnavailable(true)
        })
        .finally(() => {
          if (current) pending(false)
        })
    }, 180)
    const timeout = setTimeout(() => controller.abort(), 11500)
    return () => {
      current = false
      clearTimeout(timer)
      clearTimeout(timeout)
      controller.abort()
    }
  }, [make, model, selected, lookupYear, year, valid, manual])
  const paint = source.colors.find((c) => c.name === color)
  const cover = source.image || (unchanged ? car?.baseImage : undefined)
  const fallbackImage =
    paint?.image && paint.image === cover
      ? source.colors.find((p) => p.image && p.image !== paint.image)?.image || cover
      : cover
  const image =
    paint?.image || (unchanged && car?.color === color ? car?.catalogImage : undefined) || fallbackImage
  const choice = manual
    ? { name: manualName.trim() }
    : {
        name: make + ' ' + model,
        make,
        model,
        generation: selected?.[0],
        color: color || undefined,
        catalogImage: image,
        baseImage: fallbackImage,
      }
  const issue = manual
    ? ''
    : !make || !model
      ? 'Выберите марку и модель из подсказок.'
      : !selected && gens.length
        ? 'Выберите поколение.'
        : selected && !valid
          ? 'Год не соответствует выбранному поколению.'
          : ''
  const fields = (
    <>
      <div className="picker-head wide">
        <b>Автомобиль</b>
        {!failed && (
          <button
            className="text-button"
            type="button"
            onClick={() => {
              clear()
              setManual(!manual)
            }}
          >
            {manual ? 'Выбрать из каталога' : 'Ввести вручную'}
          </button>
        )}
      </div>
      {failed && (
        <small className="wide">Не удалось загрузить каталог. Можно указать данные вручную.</small>
      )}
      {manual ? (
        <Field title="Марка и модель" wide>
          <input
            name="name"
            required
            maxLength={112}
            value={manualName}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например, Toyota Camry"
          />
        </Field>
      ) : (
        <>
          <Suggest
            name="make"
            label="Марка"
            query={makeText}
            items={brands}
            placeholder="Škoda"
            change={(v) => {
              if (exact(brands, v) !== make) {
                modelQuery('')
                setGen('')
                clear()
              }
              makeQuery(v)
            }}
          />
          <Suggest
            name="model"
            label="Модель"
            query={modelText}
            disabled={!make}
            items={models}
            placeholder={make === 'Škoda' ? 'Octavia' : make === 'Audi' ? 'A4' : 'Модель'}
            change={(v) => {
              if (exact(models, v) !== model) {
                setGen('')
                clear()
              }
              modelQuery(v)
            }}
          />
          <Field title="Поколение" wide>
            <select
              name="generation"
              disabled={!gens.length}
              required={!!gens.length}
              value={selected?.[0] || ''}
              onChange={(e) => {
                setGen(e.target.value)
                clear()
              }}
            >
              <option value="">{model && !gens.length ? 'Нет данных' : 'Выберите поколение'}</option>
              {gens.map(([n, a, b], i) => (
                <option key={i} value={n}>
                  {n} · {a}–{b || 'н. в.'}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}
      <Field title="Год выпуска">
        <input
          name="year"
          type="number"
          inputMode="numeric"
          min={selected?.[1] || 1886}
          max={selected?.[2] || maxYear}
          required
          placeholder={selected ? String(lookupYear) : '2012'}
          value={year}
          onChange={(e) => {
            setYear(e.target.value)
            clear()
          }}
        />
      </Field>
      {!car && (
        <Field title="Пробег, км">
          <input
            required
            type="number"
            name="km"
            inputMode="numeric"
            min={0}
            max={9999999}
            placeholder="0"
          />
        </Field>
      )}
      {!manual && selected && year.length === 4 && !valid && (
        <small className="wide red">
          Укажите год выпуска с {selected[1]} по {selected[2] || maxYear - 1} или смените поколение.
        </small>
      )}
      {!manual && selected && (
        <div className="vehicle-preview wide">
          {loading && <small role="status">Подбираем фото и цвета…</small>}
          {!loading && valid && source.colors.length > 0 && (
            <>
              <Field title="Цвет кузова">
                <select
                  name="color"
                  value={color}
                  onChange={(e) => {
                    setColor(e.target.value)
                    setFallback(false)
                  }}
                >
                  <option value="">Выберите цвет</option>
                  {source.colors.map((p) => (
                    <option key={p.name} value={p.name}>
                      {paintLabel(p)}
                    </option>
                  ))}
                </select>
              </Field>
              {source.colors.every((p) => p.hex) && (
                <div className="swatches" role="group" aria-label="Цвета кузова">
                  {source.colors.map((p) => (
                    <button
                      title={paintLabel(p)}
                      type="button"
                      key={p.name}
                      aria-pressed={p.name === color}
                      aria-label={paintLabel(p)}
                      onClick={() => {
                        setColor(p.name)
                        setFallback(false)
                      }}
                    >
                      <span style={{ backgroundColor: '#' + p.hex }} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {!personal && image && (
            <div className="catalog-preview">
              <CatalogPhoto
                key={image}
                image={image}
                base={fallbackImage}
                alt={choice.name}
                onFallback={setFallback}
              />
            </div>
          )}
          {!loading && (
            <small>
              {!valid
                ? 'Укажите год, чтобы уточнить фото и цвета.'
                : personal
                  ? 'Показываем ваше фото.'
                  : !image || (fallback && image === fallbackImage)
                    ? 'Нет фото этой версии. Можно загрузить своё.'
                    : color && (!paint?.image || fallback)
                      ? 'Фото модели. Снимка в этом цвете нет.'
                      : color
                        ? 'На фото · ' + paintLabel(paint || { name: color })
                        : 'Каталожное фото модели'}
              {valid &&
                !source.colors.length &&
                (unavailable
                  ? ' Каталог цветов недоступен.'
                  : ' Нет подтверждённых цветов для этого года.')}
              {(source.source || source.photoSource) && (
                <>
                  {' '}
                  <a
                    className="source"
                    href={source.source || source.photoSource}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source.source?.includes('carsdirect')
                      ? 'CarsDirect · США'
                      : source.source?.includes('carwale')
                        ? 'CarWale · Индия'
                        : source.source?.includes('autopadre')
                          ? 'AutoPadre · США'
                          : 'Дром'}{' '}
                    ↗
                  </a>
                </>
              )}
            </small>
          )}
        </div>
      )}
    </>
  )
  return { choice, issue, fields, loading }
}
