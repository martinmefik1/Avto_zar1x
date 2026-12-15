import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFPage } from 'pdf-lib'
import type { serviceBook } from '../shared/planning.ts'
import { mediaRoot } from './runtime.ts'

export async function makeBook(book: ReturnType<typeof serviceBook>, day: string) {
  const response = await fetch(mediaRoot + 'fonts/Onest-Regular.ttf')
  if (!response.ok) throw Error('Не удалось загрузить шрифт. Проверьте соединение.')
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  // Use glyphs with Unicode mappings so the PDF text stays searchable and copyable.
  const font = await doc.embedFont(await response.arrayBuffer(), {
    features: { calt: false, liga: false, clig: false },
  })
  doc.setTitle('Сервисная книжка')
  doc.setCreator('AutoZar1x')
  const ink = rgb(0.07, 0.09, 0.11),
    dim = rgb(0.32, 0.36, 0.4),
    white = rgb(1, 1, 1),
    lime = rgb(0.74, 1, 0.29)
  const money = (n: number) =>
    n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replaceAll('\u00a0', ' ')
  const date = (iso: string) => iso.split('-').reverse().join('.')
  const prices = book.work.some((e) => e.cost != null)
  const chars = new Set(font.getCharacterSet())
  function clean(s: string) {
    return Array.from(s.replace(/\s+/gu, ' ').trim(), (c) =>
      chars.has(c.codePointAt(0)!) ? c : '?',
    ).join('')
  }
  function wrap(s: string, size: number, width: number) {
    const lines: string[] = []
    let line = ''
    for (const c of clean(s)) {
      if (font.widthOfTextAtSize(line + c, size) > width) {
        const space = line.lastIndexOf(' ')
        const split = space > line.length * 0.5 ? space : line.length
        lines.push(line.slice(0, split))
        line = line.slice(split).trimStart()
      }
      line += c
    }
    return [...lines, line]
  }
  let page: PDFPage
  let y = 0
  const text = (s: string, x: number, top: number, size = 11, color = ink, right = false) => {
    const str = clean(s)
    page.drawText(str, {
      x: x - (right ? font.widthOfTextAtSize(str, size) : 0),
      y: 842 - top,
      size,
      font,
      color,
    })
  }
  const box = (x: number, top: number, width: number, height: number, color: ReturnType<typeof rgb>) =>
    page.drawRectangle({ x, y: 842 - top - height, width, height, color })
  function newPage() {
    page = doc.addPage([595, 842])
    box(0, 0, 595, 106, ink)
    text('AutoZar1x', 36, 36, 17, lime)
    text('Сформировано ' + date(day), 559, 36, 10, white, true)
    text('Сервисная книжка', 36, 80, 28, white)
    y = 141
    for (const line of wrap(book.name, 17, 522)) {
      text(line, 36, y, 17)
      y += 22
    }
    text(
      book.year + ' г.   /   ' + money(book.km) + ' км   /   Записей ' + book.work.length,
      36,
      y + 3,
      11,
      dim,
    )
    y += 22
    box(36, y, 523, 29, rgb(0.93, 0.95, 0.94))
    text('Дата', 44, y + 19, 10, dim)
    text('Пробег, км', 197, y + 19, 10, dim, true)
    text('Работа', 216, y + 19, 10, dim)
    if (prices) text('Стоимость, ₽', 551, y + 19, 10, dim, true)
    y += 29
    box(36, 782, 523, 1, ink)
    text('Данные внесены владельцем автомобиля.', 36, 804, 10, dim)
    text('Стр. ' + doc.getPageCount(), 559, 804, 10, dim, true)
  }
  newPage()
  for (const e of book.work) {
    const lines = wrap(e.title, 11, prices ? 222 : 330)
    const h = 21 + lines.length * 15
    if (y + h > 770) newPage()
    text(date(e.date), 44, y + 22)
    text(e.km != null ? money(e.km) : '—', 197, y + 22, 11, dim, true)
    lines.forEach((v, i) => text(v, 216, y + 22 + i * 15))
    if (e.cost != null) text(money(e.cost), 551, y + 22, 11, ink, true)
    y += h
    box(36, y, 523, 0.6, rgb(0.82, 0.84, 0.86))
  }
  return new Uint8Array(await doc.save())
}
