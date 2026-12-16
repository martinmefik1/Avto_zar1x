import { cloudUrl, pagesBuild, publishableKey } from './runtime.ts'
export async function allowed() {
  if (!pagesBuild) return
  const res = await fetch(cloudUrl + '/functions/v1/account', {
    method: 'POST',
    headers: { apikey: publishableKey, 'content-type': 'application/json' },
    cache: 'no-store',
    credentials: 'omit',
    body: '{"action":"network"}',
    signal: AbortSignal.timeout(16000),
  })
  const data = await res.json()
  if (data.result === 'vpn') throw Error('Отключите VPN')
  if (!res.ok || data.result !== 'ok')
    throw Error('Не удалось проверить подключение. Повторите попытку.')
}
export function ping(key: string) {
  window.dispatchEvent(new Event('az-' + key))
}
