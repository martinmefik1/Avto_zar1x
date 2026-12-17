// The site contains private garage data. Deliberately do not cache authenticated requests.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let payload = {}
    try { payload = event.data?.json() || {} } catch {}
    const message = typeof payload.message === 'string' ? payload.message : ''
    const support = payload.kind === 'support' || message.startsWith('Поддержка AutoZar1x · ')
    const title = message.startsWith('AutoZar1x снова работает!') ? 'AutoZar1x снова работает!'
      : support ? 'Сообщение от поддержки'
      : /^Новое сообщение/.test(message) ? 'Новое сообщение'
      : /прокомментировал/i.test(message) ? 'Новый комментарий'
      : /^(На модерации|Публикация|Модерация)/i.test(message) ? 'Модерация публикации'
      : /обслуживани|срок работы/i.test(message) ? 'Напоминание о ТО'
      : /подписк|активирован|промокод/i.test(message) ? 'Подписка AutoZar1x'
      : /оплат|плат[её]ж/i.test(message) ? 'Оплата AutoZar1x'
      : 'AutoZar1x · Событие аккаунта'
    const body = (support ? message.replace(/^Поддержка AutoZar1x · /, '') : message)
      || 'Откройте уведомления в приложении.'
    await self.registration.showNotification(title, {
      body,
      tag: 'autozar1x-event-' + (payload.noticeId || Date.now()),
      icon: './public/icon-192.png',
      badge: './public/icon-192.png',
    })
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) client.postMessage('az-push-inbox')
  })())
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const scope = new URL(self.registration.scope)
      if (scope.origin === 'https://martinmefik1.github.io' || scope.origin === 'https://www.autozar1x.ru') {
        await self.clients.openWindow('https://autozar1x.ru/?inbox=1')
        return
      }
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const active = windows.find((c) => new URL(c.url).pathname === scope.pathname)
      if (active) {
        await active.focus()
        active.postMessage('az-open-inbox')
        return
      }
      await self.clients.openWindow(new URL('?inbox=1', scope).href)
    })(),
  )
})
