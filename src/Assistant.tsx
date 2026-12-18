import { useState } from 'react'
import { ArrowRight, MessageCircleQuestion, Search } from './BrandIcons.tsx'
import {
  categories,
  distance,
  mileage,
  recent,
  schedule,
  shift,
  total,
  type Entry,
} from '../shared/model.ts'
import { fmt, money, showDate, useApp } from './context.ts'
import { Row, TaskRow } from './components.tsx'

const questions = [
  'Что скоро делать?',
  'Когда меняли деталь?',
  'Сколько ушло на ремонт?',
  'Сколько стоит 1 км?',
]

function Repairs({ entries }: { entries: Entry[] }) {
  const { go } = useApp()
  const repairs = entries.filter((e) => e.kind === 'repair')
  const max = repairs.reduce<Entry | undefined>(
    (max, e) => (!max || e.cost > max.cost ? e : max),
    undefined,
  )
  return max ? (
    <>
      <p>
        За всё время на ремонт ушло <b>{money(total(repairs))}</b>. Самая дорогая работа — «{max.title}»
        за {money(max.cost)}, {showDate(max.date, true)}.
      </p>
      <button className="text-button" onClick={() => go('journal', 'repair')}>
        Все ремонты <ArrowRight size={16} />
      </button>
    </>
  ) : (
    <p>Ремонтов пока нет. Добавьте их в журнал с категорией «Ремонт».</p>
  )
}
function Part({ entries }: { entries: Entry[] }) {
  const { car, open } = useApp()
  const [query, setQuery] = useState('')
  const parts = entries.filter((e) => ['repair', 'tires', 'service', 'note', 'other'].includes(e.kind))
  const words = query
    .toLowerCase()
    .replaceAll('ё', 'е')
    .split(/[^а-яa-z0-9]+/)
    .filter(Boolean)
    .map((s) => (s.length >= 5 ? s.slice(0, -1) : s))
  const hit = parts.find((e) => {
    const text = (e.title + ' ' + e.note + ' ' + categories[e.kind]).toLowerCase().replaceAll('ё', 'е')
    return words.every((w) => text.includes(w))
  })
  return (
    <>
      <label className="search">
        <Search size={18} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Название детали или работы, например масло"
          type="search"
          aria-label="Название детали или работы"
        />
      </label>
      {hit ? (
        <>
          <p>
            Последняя запись от <b>{showDate(hit.date, true)}</b>
            {hit.km != null ? ' · с тех пор ' + fmt(mileage(car) - hit.km) + ' км' : ''}
          </p>
          <Row e={hit} expanded />
        </>
      ) : (
        <>
          <p>Такой записи нет. Проверьте название или добавьте работу с датой и пробегом.</p>
          <button className="text-button" onClick={() => open({ type: 'entry', kind: 'service' })}>
            Записать работу <ArrowRight size={16} />
          </button>
        </>
      )}
    </>
  )
}
export function Assistant() {
  const { car, day, go, open } = useApp()
  const [question, set] = useState(-1)
  const entries = car.entries.slice().sort(recent)
  const next = schedule(car, day)[0]
  const period = entries.filter((e) => e.date >= shift(day, -89))
  const km = distance(period)
  return (
    <section className="card assistant">
      <div className="assistant-header">
        <MessageCircleQuestion size={23} className="lime" />
        <h2>Автоассистент</h2>
      </div>
      <div className="questions">
        {questions.map((q, i) => (
          <button key={q} aria-pressed={i === question} onClick={() => set(i === question ? -1 : i)}>
            {q}
          </button>
        ))}
      </div>
      {question !== -1 && (
        <div className="answer" aria-live="polite">
          {question === 0 &&
            (next ? (
              <>
                <p>
                  Ближайшая работа по вашему плану
                  {next.task.budget ? ' обойдётся примерно в ' + money(next.task.budget) : ''}. Откройте
                  её, чтобы уточнить срок или отметить выполнение.
                </p>
                <TaskRow s={next} expanded />
              </>
            ) : (
              <>
                <p>В плане ещё нет работ. Начните с ближайшего ТО по регламенту вашего автомобиля.</p>
                <button className="text-button" onClick={() => open({ type: 'editTask' })}>
                  Запланировать ТО <ArrowRight size={16} />
                </button>
              </>
            ))}
          {question === 1 && <Part entries={entries} />}
          {question === 2 && <Repairs entries={entries} />}
          {question === 3 && (
            <>
              {km > 0 ? (
                <p>
                  За 90 дней записано <b>{money(total(period))}</b> расходов и <b>{fmt(km)} км</b> пути.
                  Один километр обходится в <b>{fmt(total(period) / km, 2)} ₽</b> по данным журнала.
                </p>
              ) : (
                <p>
                  Нужны хотя бы два разных показания одометра за последние 90 дней. Обновите пробег после
                  поездки.
                </p>
              )}
              <button
                className="text-button"
                onClick={() => (km ? go('costs') : open({ type: 'entry', kind: 'mileage' }))}
              >
                {km ? 'К расходам' : 'Обновить пробег'}
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
