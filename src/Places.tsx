import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CreatorMark,  MapPinned, Plus, Search, ArrowUpRight, ThumbsUp, Trash2, MapPin, X  } from './BrandIcons.tsx'
import { useApp, fmt } from './context.ts'
import { legal } from './Preferences.tsx'
import { useSignal } from './signals.ts'
const kinds = {
  fuel: 'АЗС',
  service: 'Сервис',
  wash: 'Мойка',
  parts: 'Запчасти',
  tyres: 'Шиномонтаж',
  other: 'Другое',
}
type Place = {
  id: number
  city: string
  title: string
  kind: keyof typeof kinds
  address: string
  detail: string
  price: number
  currency: string
  slug: string
  nickname: string
  owner: boolean
  voted: boolean
  helpful: number
  created_at: string
  removable: boolean
}
type Listing = { mine: string | null; items: Place[] }
async function request<T>(op: string, args: Record<string, unknown>) {
  return (await import('./cloud.ts')).social<T>(op, args)
}
export default function Places() {
  const { user, open, run, busy, toast } = useApp()
  const [data, set] = useState<Listing>(),
    [editing, edit] = useState(false),
    [query, search] = useState(''),
    [kind, filter] = useState(''),
    [error, fail] = useState(''),
    [more, next] = useState(false)
  const seq = useRef(0)
  async function refresh(q = query, k = kind, before?: number) {
    const n = ++seq.current
    try {
      const r = await request<Listing>('places', { q, kind: k, before })
      if (n !== seq.current) return
      set((old) => (before && old ? { ...r, items: [...old.items, ...r.items] } : r))
      next(r.items.length === 25)
      fail('')
    } catch (e) {
      if (n === seq.current) fail(e instanceof Error ? e.message : 'Не удалось загрузить места')
    }
  }
  useEffect(() => {
    if (!user) return
    const t = setTimeout(() => void refresh(), 200)
    return () => {
      ++seq.current
      clearTimeout(t)
    }
  }, [query, kind, user?.id])
  useSignal('feed', () => {
    if (user && !editing && (!data || data.items.length <= 25)) void refresh()
  })
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    void run(async () => {
      await request('addPlace', fields)
      edit(false)
      filter('')
      search('')
      await refresh('', '')
      toast('Место опубликовано')
    })
  }
  const options = Object.entries(kinds).map(([v, name]) => (
    <option key={v} value={v}>
      {name}
    </option>
  ))
  return (
    <section className="places stack">
      <article className="card place-lead">
        <MapPinned size={32} className="lime" />
        <div>
          <h2>Где выгоднее?</h2>
          <p>Делитесь ценами на топливо, запчасти и услуги. Перед поездкой уточните цену у продавца.</p>
        </div>
        {!user ? (
          <button className="btn primary" onClick={() => open({ type: 'auth' })}>
            Войти и посмотреть
          </button>
        ) : (
          data && (
            <button
              className="btn primary"
              onClick={() => (data.mine ? edit(!editing) : location.assign('#community/!create'))}
            >
              {editing ? <X size={18} /> : <Plus size={18} />}
              {!data.mine ? 'Создать профиль водителя' : editing ? 'Закрыть' : 'Добавить место'}
            </button>
          )
        )}
      </article>
      {user && (
        <>
          {editing && (
            <form className="card place-form stack" onSubmit={submit}>
              <h2>Поделиться местом</h2>
              <div className="parts">
                <label>
                  Город
                  <input name="city" minLength={2} maxLength={64} required />
                </label>
                <label>
                  Категория
                  <select name="kind" defaultValue={kind || 'service'}>
                    {options}
                  </select>
                </label>
              </div>
              <label>
                Название
                <input name="title" minLength={2} maxLength={90} required />
              </label>
              <label>
                Адрес организации
                <input name="address" minLength={3} maxLength={160} required />
              </label>
              <label>
                Что входит в цену
                <textarea
                  name="detail"
                  placeholder="Например, замена масла с фильтром и работой"
                  required
                  minLength={4}
                  maxLength={360}
                />
              </label>
              <div className="parts">
                <label>
                  Цена
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    max="99999999"
                    inputMode="decimal"
                    name="price"
                  />
                </label>
                <label>
                  Валюта
                  <select name="currency">
                    <option value="RUB">₽ · RUB</option>
                    <option>BYN</option>
                  </select>
                </label>
              </div>
              <small>Без домашних адресов, личных контактов и рекламы.</small>
              <label className="share-check">
                <input type="checkbox" required value="yes" name="agree" />
                Разрешаю показать место и мой публичный профиль участникам сообщества.
              </label>
              <a className="text-button" href={legal('sharing')} target="_blank" rel="noreferrer">
                Условия публикации
              </a>
              <button className="btn primary" disabled={busy}>
                Опубликовать
              </button>
            </form>
          )}
          <div className="places-search">
            <Search size={18} />
            <input
              aria-label="Поиск мест"
              type="search"
              maxLength={80}
              placeholder="Город, адрес, услуга"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select aria-label="Категория" value={kind} onChange={(e) => filter(e.target.value)}>
              <option value="">Все категории</option>
              {options}
            </select>
          </div>
          {error ? (
            <button className="text-button" onClick={() => refresh()}>
              {error} · Повторить
            </button>
          ) : !data ? (
            <p role="status">Ищем места…</p>
          ) : !data.items.length ? (
            <div className="blank stack">
              <MapPin size={30} />
              <h3>{query || kind ? 'Мест по запросу нет' : 'Здесь пока нет мест'}</h3>
              <p>
                {query || kind
                  ? 'Измените город или категорию.'
                  : 'Поделитесь первым проверенным адресом.'}
              </p>
            </div>
          ) : (
            <div className="place-list">
              {data.items.map((p) => (
                <article key={p.id} className="card place-card">
                  <div>
                    <small>
                      {kinds[p.kind]} · {new Date(p.created_at).toLocaleDateString('ru-RU')}
                    </small>
                    <strong>
                      {fmt(p.price, Number.isInteger(p.price) ? 0 : 2)}{' '}
                      {p.currency === 'RUB' ? '₽' : 'BYN'}
                    </strong>
                  </div>
                  <h3 translate="no">{p.title}</h3>
                  <p translate="no">{p.detail}</p>
                  <a
                    translate="no"
                    className="text-button"
                    target="_blank"
                    rel="noreferrer"
                    href={
                      'https://yandex.ru/maps/?text=' + encodeURIComponent(p.city + ', ' + p.address)
                    }
                  >
                    {p.city}, {p.address} <ArrowUpRight size={17} />
                  </a>
                  <a href={'#community/' + p.slug} translate="no">
                    @{p.slug} {p.owner && <span className="owner-mark az-owner-symbol" title="Создатель AutoZar1x" aria-label="Создатель AutoZar1x"><CreatorMark size={18}/></span>}
                  </a>
                  <div>
                    <button
                      className="text-button"
                      aria-pressed={p.voted}
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await request('helpful', { id: p.id, on: !p.voted })
                          set(
                            (old) =>
                              old && {
                                ...old,
                                items: old.items.map((x) =>
                                  x.id === p.id
                                    ? { ...p, voted: !p.voted, helpful: p.helpful + (p.voted ? -1 : 1) }
                                    : x,
                                ),
                              },
                          )
                        })
                      }
                    >
                      <ThumbsUp size={16} />
                      Полезно · {p.helpful}
                    </button>
                    {p.removable && (
                      <button
                        aria-label="Удалить место"
                        disabled={busy}
                        onClick={() =>
                          open({
                            type: 'confirm',
                            title: 'Удалить место?',
                            description: p.title + ' · ' + p.city,
                            action: () => {
                              open(null)
                              void run(async () => {
                                await request('removePlace', { id: p.id })
                                set(
                                  (old) =>
                                    old && { ...old, items: old.items.filter((x) => x.id !== p.id) },
                                )
                              })
                            },
                          })
                        }
                      >
                        <Trash2 size={17} />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {more && data && (
            <button
              className="btn secondary"
              onClick={() => refresh(query, kind, data.items.at(-1)?.id)}
            >
              Ещё места
            </button>
          )}
        </>
      )}
    </section>
  )
}
