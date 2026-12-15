import { catalogMedia, type CatalogMedia } from '../shared/model.ts'
import { cloudUrl, mediaRoot, publishableKey } from './runtime.ts'

export type Generation = [string, number, number | null]
export type Makes = Record<string, Record<string, Generation[]>>
const aliases: Record<string, string> = {
  Škoda: 'шкода',
  Octavia: 'октавия октавиa',
  'Octavia Combi': 'октавия комби',
  Rapid: 'рапид',
  Superb: 'суперб',
  Kodiaq: 'кодиак кодьяк',
  Fabia: 'фабия',
  Karoq: 'карок',
  Audi: 'ауди',
  A4: 'а4',
  A6: 'а6',
  A3: 'а3',
  BMW: 'бмв',
  '3 Series': '3 серия 320 320i 330',
  '5 Series': '5 серия 520 530',
  Toyota: 'тойота',
  Camry: 'камри',
  Corolla: 'королла',
  Lada: 'лада ваз',
  Vesta: 'веста',
  Granta: 'гранта',
  Priora: 'приора',
  Niva: 'нива',
  Hyundai: 'хендай хёндай хундай',
  Solaris: 'солярис',
  Kia: 'киа кия',
  Rio: 'рио',
  Volkswagen: 'фольксваген vw',
  Polo: 'поло',
  Passat: 'пассат',
  Ford: 'форд',
  Focus: 'фокус',
  Honda: 'хонда',
  Civic: 'сивик',
  'Mercedes-Benz': 'мерседес бенц',
  Renault: 'рено',
  Logan: 'логан',
  Duster: 'дастер',
  Sandero: 'сандеро',
  Kaptur: 'каптур',
  Tiguan: 'тигуан',
  RAV4: 'рав4',
  K5: 'к5',
  X5: 'х5',
  X3: 'х3',
  A5: 'а5',
  Q5: 'ку5',
  A7: 'а7',
  Q7: 'ку7',
  'E-Class': 'ешка е-класс',
  'C-Class': 'цешка с-класс',
  Creta: 'крета',
  Sportage: 'спортейдж спортаж',
  Sonata: 'соната',
  Elantra: 'элантра',
  Largus: 'ларгус',
  Kalina: 'калина',
  Jolion: 'джолион',
  Coolray: 'кулрей',
  Monjaro: 'монджаро',
  CX5: 'сх5',
  'CX-5': 'сх5',
  Nissan: 'ниссан',
  Mazda: 'мазда',
  Mitsubishi: 'митсубиси',
  Chevrolet: 'шевроле',
  Haval: 'хавал хавейл',
  Geely: 'джили',
  Chery: 'чери',
  Lexus: 'лексус',
  Volvo: 'вольво',
  Tesla: 'тесла',
  Porsche: 'порше',
  Subaru: 'субару',
  Opel: 'опель',
}
export const normalize = (str: string) =>
  str
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\d]+/gu, '')
function variants(v: string) {
  return [normalize(v), ...(aliases[v] || '').split(' ').filter(Boolean).map(normalize)]
}
export function exact(items: string[], value: string) {
  const query = normalize(value)
  return (
    items.find((i) => normalize(i) === query) || items.find((i) => variants(i).includes(query)) || ''
  )
}
export function matches(items: string[], value: string) {
  const q = normalize(value)
  if (!q) return items
  const ranked = items.map((name) => ({
    name,
    rank: Math.min(
      ...variants(name).map((n) => (n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3)),
    ),
  }))
  return ranked
    .filter((r) => r.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.name)
}
async function asset<T>(file: string): Promise<T> {
  const res = await fetch(mediaRoot + 'catalog/' + file + '-v1.json')
  if (!res.ok) throw Error('Не удалось загрузить каталог.')
  return res.json()
}
let db: Promise<Makes> | undefined, saved: Promise<Record<string, CatalogMedia>> | undefined
export function catalog() {
  return (db ??= asset<Makes>('vehicles').catch((e) => {
    db = undefined
    throw e
  }))
}
const slug = (x: string) =>
  x
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
export function mediaKey(make: string, model: string, year: number, start: number) {
  if (make === 'Škoda' && model === 'Octavia') {
    if (start === 1996) return 'skoda_octavia20012010'
    if (start === 2004) return 'skoda_laura'
    if (start === 2012)
      return 'skoda_octavia-' + (year < 2015 ? '2013-2015' : year < 2017 ? '2015-2017' : '2017-2021')
    return 'skoda_octavia'
  }
  if (make === 'Škoda' && model === 'Superb' && year >= 2016 && year <= 2019)
    return 'skoda_superb-2016-2020'
  return [slug(make), slug(model), year].join('_')
}
const memory = new Map<string, CatalogMedia>()
export async function media(
  make: string,
  model: string,
  year: number,
  gen: Generation,
  signal: AbortSignal,
) {
  const [, start, until] = gen
  const end = until ?? new Date().getFullYear() + 1
  const id = [make, model, year, start, end].join('|')
  if (memory.has(id)) return memory.get(id)!
  const cache = await (saved ??= asset<Record<string, CatalogMedia>>('media')).catch(() => {
    saved = undefined
    return null
  })
  const preset = cache?.[mediaKey(make, model, year, start)]
  if (preset?.colors.length) return catalogMedia.parse(preset)
  try {
    const res = await fetch(cloudUrl + '/functions/v1/catalog', {
      method: 'POST',
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({ make, model, year, start, end }),
    })
    if (!res.ok) throw Error()
    const data = catalogMedia.parse(await res.json())
    if (!data.image && preset?.image) data.image = preset.image
    if (data.image || data.colors.length) memory.set(id, data)
    return data
  } catch (error) {
    if (preset) return catalogMedia.parse(preset)
    throw error
  }
}
