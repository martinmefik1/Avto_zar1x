// The site contains private garage data. Deliberately do not cache authenticated requests.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('AutoZar1x', {
      body: 'Новое событие. Откройте уведомления в приложении.',
      tag: 'autozar1x-inbox',
      icon: './public/icon-192.png',
      badge: './public/icon-192.png',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const scope = new URL(self.registration.scope)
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
