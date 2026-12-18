import { useState } from 'react'
import { Plus, Trash2, Copy, ScanLine, ClipboardCheck, ArrowUpRight } from './BrandIcons.tsx'
import { compareEstimate } from '../shared/estimate.ts'
import { money, fmt, useApp, showDate } from './context.ts'
import { pagesBuild } from './runtime.ts'
import { recent } from '../shared/model.ts'

export function Tools({ focus }: { focus?: 'scan' | 'estimate' }) {
  const { pro, open } = useApp()
  return (
    <div className={'perks ' + (focus || '')}>
      {focus !== 'estimate' && (
        <button
          onClick={() =>
            open(pro ? { type: 'entry', scan: true, kind: 'other' } : { type: 'pro', tier: 'Pro' })
          }
        >
          <ScanLine />
          <span>
            <b>Сканер чеков {!pro && <em>PRO</em>}</b>
            <small>Сканируйте QR-код чека или загрузите снимок. Сумма и дата заполнятся сами.</small>
          </span>
          <ArrowUpRight />
        </button>
      )}
      {focus !== 'scan' && (
        <button onClick={() => open(pro ? { type: 'estimate' } : { type: 'pro', tier: 'Pro' })}>
          <ClipboardCheck />
          <span>
            <b>Проверка сметы СТО {!pro && <em>PRO</em>}</b>
            <small>Сравнить цены и работы с журналом</small>
          </span>
          <ArrowUpRight />
        </button>
      )}
    </div>
  )
}
const blank = () => ({ title: '', price: '' })
export function Estimate() {
  const { car, day, toast, run, busy } = useApp()
  const [lines, set] = useState([blank()])
  const [report, show] = useState<ReturnType<typeof compareEstimate>>()
  const enteredTotal=lines.reduce((sum,l)=>sum+(Number.isFinite(Number(l.price))?Math.max(0,Number(l.price)):0),0)
  const suggestions = [
    ...new Set([
      ...car.entries
        .filter((e) => ['service', 'repair', 'tires'].includes(e.kind))
        .sort(recent)
        .map((e) => e.title),
      ...car.tasks.map((t) => t.title),
    ]),
  ]
  const update = (i: number, values: Partial<ReturnType<typeof blank>>) => {
    set(lines.map((l, j) => (i === j ? { ...l, ...values } : l)))
    show(undefined)
  }
  return (
    <div className="stack estimate">
      <div className="az-estimate-intro"><h3>Проверка сметы СТО</h3><p>1. Перенесите каждую позицию из сметы мастера.<br/>2. Укажите полную стоимость этой позиции.<br/>3. Сравните с вашей историей ремонта и планом ТО.</p><small>Сервис не оценивает рыночные цены и не определяет исправность автомобиля.</small></div>
      {suggestions.length > 0 && (
        <div className="suggestions">
          {suggestions.slice(0, 4).map((s) => (
            <button
              type="button"
              key={s}
              onClick={() => {
                const idx = lines.findIndex((l) => !l.title)
                if (idx >= 0) update(idx, { title: s })
                else if (lines.length < 30) {
                  set([...lines, { title: s, price: '' }])
                  show(undefined)
                }
              }}
            >
              {s} ＋
            </button>
          ))}
        </div>
      )}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          void run(async () => {
            if (pagesBuild) await (await import('./cloud.ts')).requirePro()
            const result = compareEstimate(
              car,
              day,
              lines.map((l) => ({ title: l.title.trim(), price: Number(l.price) })),
            )
            if (result.rows.length !== lines.length)
              return toast('Проверьте название и цену каждой работы.')
            show(result)
          })
        }}
      >
        <datalist id="operations">
          {suggestions.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </datalist>
        {lines.map((l, i) => (
          <div key={i} className="fleet-line">
            <input
              aria-label={'Работа ' + (i + 1)}
              list="operations"
              value={l.title}
              required
              placeholder="Замена масла"
              maxLength={90}
              onChange={(e) => update(i, { title: e.target.value })}
            />
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min=".01"
              max={99999999}
              aria-label={'Цена ' + (i + 1)}
              required
              placeholder="Цена, ₽"
              value={l.price}
              onChange={(e) => update(i, { price: e.target.value })}
            />
            {lines.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  set(lines.filter((_, j) => i !== j))
                  show(undefined)
                }}
                aria-label="Убрать работу"
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>
        ))}
        {lines.length < 30 && (
          <button
            className="text-button"
            type="button"
            onClick={() => {
              show(undefined)
              set([...lines, blank()])
            }}
          >
            <Plus size={16} />
            Ещё работа
          </button>
        )}
        <div className="az-service-summary"><div><small>Позиций в смете</small><b>{lines.length}</b></div><div><small>Общая сумма</small><b>{money(enteredTotal)}</b></div></div>
        <button className="btn primary" disabled={busy}>
          Сравнить с историей и планом ТО
        </button>
      </form>
      {report && (
        <>
          <h3>Результат проверки</h3><strong>Итого по смете · {money(report.total)}</strong><small>Совпадений с журналом: {report.rows.filter(r=>r.prior).length} из {report.rows.length}</small>
          {report.check > 0 && (
            <div className="scan-ad">
              <ClipboardCheck />
              <span>
                <b>Стоит уточнить у мастера позиции на {money(report.check)}</b>
                <small>
                  Это стоимость работ, которые стоит обсудить с мастером. Итог зависит от состояния
                  автомобиля и состава сметы.
                </small>
              </span>
            </div>
          )}
          {report.rows.map((r, i) => (
            <article key={i} className="story">
              <h3>
                {r.title} · {money(r.price)}
              </h3>
              {r.duplicate && <b className="orange">Повтор в смете</b>}
              {r.prior ? (
                <p>
                  Последняя запись · {showDate(r.prior.date, true)}
                  {r.distance != null ? ' · ' + fmt(r.distance) + ' км назад' : ''}
                  {r.prior.cost ? ' · ' + money(r.prior.cost) : ''}
                </p>
              ) : (
                <p>Нет сопоставимой записи в журнале. Это не означает, что работа лишняя.</p>
              )}
              {r.difference !== null && (
                <b>
                  Разница с прошлой ценой · {r.difference > 0 ? '+' : ''}
                  {money(r.difference)}
                </b>
              )}
              {r.task && (
                <p>
                  По вашему плану ·{' '}
                  {r.task.late
                    ? 'срок наступил'
                    : r.task.byKm
                      ? 'через ' + fmt(r.task.km) + ' км'
                      : showDate(r.task.task.dueDate!, true)}
                </p>
              )}
              <p>{r.question}</p>
            </article>
          ))}
          <button
            className="btn secondary"
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(
                  report.rows
                    .map((r) => r.title + ' · ' + money(r.price) + '\n' + r.question)
                    .join('\n\n'),
                )
                toast('Вопросы скопированы')
              })
            }
          >
            <Copy size={17} />
            Скопировать вопросы мастеру
          </button>
          <small>
            Сверяем названия с вашим журналом. Без осмотра нельзя определить, нужен ли ремонт. Сравните
            артикулы, количество деталей и состав работ.
          </small>
        </>
      )}
    </div>
  )
}
