// Same normalisation as autozar1x_private.public_key. The personal name remains encrypted.
export function aliasKey(value: string) {
  const letters = 'ахоеурскіӏ',
    mapped = 'axoeуpckil'
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ахоеурскіӏ]/gu, (c) => mapped[letters.indexOf(c)])
    .replace(/[^\p{L}\p{N}]/gu, '')
}
export function reserved(name: string) {
  const key = aliasKey(name)
  return (
    !key ||
    /^(auto|aвto|aвтo)?([zз3]a[rp][i1lи](x|[kк]c)|owner|admin|support|moderator)(pro)?$/.test(key)
  )
}
export async function aliasTag(name: string) {
  const message = new TextEncoder().encode('az1-nickname-v1:' + aliasKey(name))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', message)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
}
