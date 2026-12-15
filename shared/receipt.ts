export type Receipt = { date: string; cost: number; id: string }
export async function fiscalQR(raw: string, day: string): Promise<Receipt> {
  const qr = new URLSearchParams(raw.trim().replace(/^.*?\?/, ''))
  const get = (k: string) => (qr.getAll(k).length === 1 ? qr.get(k)! : '')
  const t = get('t').match(/^(\d{4})(\d\d)(\d\d)T([01]\d|2[0-3])[0-5]\d(?:[0-5]\d)?$/i)
  const date = t ? t.slice(1, 4).join('-') : ''
  const cost = Number(get('s'))
  if (
    !date ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date < '1900-01-01' ||
    date > day ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(get('s')) ||
    cost <= 0 ||
    cost > 99999999 ||
    get('n') !== '1' ||
    !/^\d{16}$/.test(get('fn')) ||
    !['i', 'fp'].every((k) => /^\d{1,12}$/.test(get(k)))
  )
    throw Error('Нужен QR-код российского кассового чека на покупку. Проверьте дату и тип операции.')
  const key = ['az-check-v1', get('fn'), Number(get('i')), Number(get('fp'))].join(':')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const id = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
  return { date, cost, id }
}
