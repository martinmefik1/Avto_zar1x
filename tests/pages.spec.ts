import { test, expect } from '@playwright/test'
import { once } from 'node:events'
import { resolve } from 'node:path'
import express from 'express'

// Match GitHub Pages: a project subpath, plain files and no backend routes.
const files = express()
const prefix = '/Avto_zar1x/'
files.get(prefix, (_req, res) => res.sendFile(resolve('index.html')))
files.use(prefix + 'site', express.static('site'))
files.use(prefix + 'public', express.static('public'))
let server: ReturnType<typeof files.listen>
test.beforeAll(async () => {
  server = files.listen(0, '127.0.0.1')
  if (!server.listening) await once(server, 'listening')
})
test.afterAll(() => {
  server.close()
})
test.use({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true })

function siteUrl() {
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Локальный сервер недоступен.')
  return 'http://127.0.0.1:' + address.port + prefix
}

test('GitHub Pages открывает регистрацию до добавления машины и проверяет пароли до отправки', async ({
  page,
}) => {
  const url = siteUrl()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('request', (req) => {
    // WebKit exposes its own local media buffers as same-origin blob requests.
    const target = new URL(req.url())
    if (target.protocol === 'blob:' && target.origin === new URL(url).origin) return
    if (req.url().includes('/api/') || !req.url().startsWith(url)) errors.push(req.url())
  })
  await page.goto(url)
  await page.getByRole('button', { name: 'Пропустить' }).click()
  await expect(page.getByRole('button', { name: 'Демо-режим' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('BMW')
  await expect(page.locator('.hero, .metric, .car-image, nav')).toHaveCount(0)
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(12, 13, 15)')
  await page.getByText('Добавить свой автомобиль').click()
  const modal = page.getByRole('dialog')
  await expect(modal.locator('[name=make]')).toHaveCount(0)
  await modal.locator('[name=email]').fill('mismatch@example.org')
  await modal.locator('[name=password]').fill('abc-12345')
  await modal.locator('[name=repeat]').fill('abc-12346')
  await modal.locator('[name=word]').fill('фраза для теста входа')
  await modal.getByRole('button', { name: 'Создать аккаунт' }).click()
  await expect(modal).toContainText('Пароли не совпадают')
  await modal.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(modal.locator('[name=repeat]')).toHaveCount(0)
  await modal.getByText('Забыли пароль?').click()
  await expect(modal.locator('[name=code]')).toBeVisible()
  await modal.getByLabel('Закрыть').click()
  await page.getByLabel('Профиль').click()
  await expect(modal.getByText('Создать аккаунт')).toBeVisible()
  await expect(modal.getByText('Скачать резервную копию')).toBeVisible()
  await modal.getByText('Тарифы и промокоды').click()
  await expect(modal).toContainText('Бесплатный тариф рассчитан на один автомобиль')
  await modal.getByText('Создать аккаунт').click()
  await expect(modal.locator('[name=email]')).toBeVisible()
  expect(errors).toEqual([])
})

test('Переход из демо требует входа. Старый локальный гараж и профиль остаются доступны', async ({
  page,
}) => {
  await page.goto(siteUrl())
  await page.getByRole('button', { name: 'Пропустить' }).click()
  const channel = 'https://youtube.com/@zarix_pro?si=jyfzdo8BPskD7wIH'
  const profile = page.locator('header .account')
  const modal = page.getByRole('dialog')
  const demo = page.locator('.hero .demo-label')
  await expect(page.locator('.welcome')).toBeVisible()
  await expect(page.locator('footer .creator')).toHaveAttribute('href', channel)
  await profile.click()
  await expect(modal.getByRole('link', { name: /@zarix_pro/ })).toHaveAttribute('href', channel)
  await modal.getByText('Создать профиль').click()
  await modal.locator('[name=name]').fill('Анна Орлова')
  await modal.locator('[name=city]').fill('Омск')
  await modal.locator('[name=drivingSince]').fill('2018')
  await modal.getByLabel('Фото профиля').setInputFiles('public/bmw.webp')
  await expect(modal.getByText('Убрать фото')).toBeVisible()
  await modal.getByText('Сохранить профиль').click()
  await expect(modal).toContainText('Омск · За рулём с 2018 г.')
  await page.reload()
  await expect(profile.locator('img')).toHaveJSProperty('naturalWidth', 256)
  await profile.click()
  await modal.getByText('Изменить профиль').click()
  await modal.getByText('Убрать фото').click()
  await modal.locator('[name=name]').fill('Анна Волкова')
  await modal.getByText('Сохранить профиль').click()
  await expect(modal).toContainText('Анна Волкова')
  await modal.getByLabel('Закрыть').click()

  await page.getByRole('button', { name: 'Демо-режим' }).click()
  await expect(demo).toHaveText('Демо')
  await demo.click()
  await modal.getByText('Добавить свой автомобиль').click()
  await expect(modal.locator('[name=email]')).toBeVisible()
  await modal.getByLabel('Закрыть').click()
  // Simulate a personal garage saved by a version that predated cloud accounts.
  await page.evaluate(() => {
    const key = 'autozar1x-guest-v1'
    const garage = JSON.parse(localStorage.getItem(key)!)
    garage.selected = garage.cars[0].id = 'personal-test'
    garage.cars[0].entries = [{ ...garage.cars[0].entries[0], kind: 'mileage', km: 54000 }]
    garage.cars[0].tasks = []
    localStorage.setItem(key, JSON.stringify(garage))
  })
  await page.reload()
  await expect(profile.locator('.driver-avatar')).toHaveText('АВ')
  await expect(page.locator('h1')).toHaveText('BMW 320i')
  await expect(demo).toHaveCount(0)
  await profile.click()
  await modal.getByText('Изменить профиль').click()
  await modal.getByLabel('Удалить').click()
  await modal.getByRole('button', { name: 'Удалить' }).click()
  await expect(modal).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.metric.lime')).toContainText('54 000')
  await profile.click()
  await expect(modal.getByText('Создать профиль')).toBeVisible()
})

test('Демо открывается только по кнопке, в том числе после обновления старой версии', async ({
  page,
}) => {
  const photos: string[] = []
  page.on('request', (req) => {
    if (req.url().endsWith('/bmw.webp')) photos.push(req.url())
  })
  const start = page.getByRole('button', { name: 'Демо-режим' })
  const leave = page.getByRole('button', { name: 'Выйти из демо' })
  await page.goto(siteUrl() + '#journal')
  await page.getByRole('button', { name: 'Пропустить' }).click()
  await expect(start).toBeVisible()
  await expect(page.locator('.entry, .task, .car-image')).toHaveCount(0)
  expect(photos).toHaveLength(0)
  expect(await page.evaluate(() => localStorage.getItem('autozar1x-guest-v1'))).toBeNull()
  await start.click()
  await expect(page.locator('h1')).toHaveText('BMW 320i')
  await expect
    .poll(() => page.locator('.hero img').evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await page.getByRole('link', { name: 'Расходы' }).click()
  await leave.click()
  await expect(start).toBeVisible()
  await expect(page.locator('body')).not.toContainText('BMW')
  await start.click()
  await expect(leave).toBeVisible()
  await page.reload()
  await expect(start).toBeVisible()
  await expect(page.locator('nav, .hero, .car-image, .metric')).toHaveCount(0)
  await expect(leave).toHaveCount(0)
})

test('Приветствие показывается один раз, звук, субтитры, перемотка и повторный просмотр работают', async ({
  page,
}) => {
  const files: string[] = []
  page.on('request', (req) => {
    if (req.url().endsWith('.mp4')) files.push(req.url())
  })
  await page.goto(siteUrl())
  const video = page.locator('video')
  await expect(video).toHaveAttribute('src', './public/intro/road-v.mp4')
  await expect(video).toHaveJSProperty('muted', true)
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime), { timeout: 10000 })
    .toBeGreaterThan(0.5)
  await expect(page.locator('.intro-cue')).toContainText('тысяча километров')
  await page.getByRole('button', { name: 'Включить звук' }).click()
  await expect(video).toHaveJSProperty('muted', false)
  await page.getByRole('button', { name: 'Субтитры' }).click()
  await expect(page.locator('.intro-cue')).toHaveCount(0)
  await page.getByRole('button', { name: 'Пауза' }).click()
  await expect(video).toHaveJSProperty('paused', true)
  await page.getByRole('slider').fill('59')
  await page.getByRole('button', { name: 'Продолжить просмотр' }).click()
  await expect(page.locator('.welcome')).toBeVisible({ timeout: 8000 })
  expect(files.every((f) => f.endsWith('/road-v.mp4'))).toBe(true)
  await page.reload()
  await expect(page.locator('.welcome')).toBeVisible()
  await expect(video).toHaveCount(0)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.getByText('О проекте · 1:00').click()
  await expect(video).toHaveAttribute('src', './public/intro/road-h.mp4')
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await expect(page.locator('.welcome')).toBeVisible()
})
test('О проекте возвращает в профиль после просмотра и запускает видео заново', async ({ page }) => {
  await page.goto(siteUrl())
  await page.getByRole('button', { name: 'Пропустить' }).click()
  await page.getByLabel('Профиль').click()
  const about = page.getByRole('region', { name: 'О проекте' })
  const replay = about.getByRole('button', { name: /Смотреть ещё раз/ })
  await expect(about.locator('img')).toHaveJSProperty('naturalWidth', 3840)
  await replay.click()
  const player = page.getByRole('dialog', { name: 'Видео о проекте' })
  const video = player.locator('video')
  await expect(video).toHaveJSProperty('muted', false)
  await expect
    .poll(() => video.evaluate((v) => (v as HTMLVideoElement).currentTime))
    .toBeGreaterThan(0.5)
  await player.getByRole('slider').fill('59')
  await expect(player).toHaveCount(0, { timeout: 8000 })
  await expect(replay).toBeVisible()
  await replay.click()
  await expect(video).toHaveJSProperty('paused', false)
  expect(await video.evaluate((v) => (v as HTMLVideoElement).currentTime)).toBeLessThan(3)
  await page.keyboard.press('Escape')
  await expect(player).toHaveCount(0)
  await expect(replay).toBeVisible()
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await page.getByRole('button', { name: 'Демо-режим' }).click()
  await page
    .locator('footer')
    .getByRole('button', { name: /О проекте/ })
    .click()
  await player.getByRole('button', { name: 'Закрыть' }).click()
  await expect(page.locator('h1')).toHaveText('BMW 320i')
})
test('Если видео не загрузилось, можно продолжить работу, а заставка не повторяется', async ({
  page,
}) => {
  await page.route('**/*.mp4', (r) => r.abort())
  await page.goto(siteUrl())
  await page.getByText('Перейти на сайт').click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Демо-режим' })).toBeVisible()
  await page.goto(siteUrl() + '#intro')
  await page.reload()
  await expect(page.getByText('Видео не загрузилось.', { exact: false })).toBeVisible()
  await page.getByText('Перейти на сайт').click()
  await expect(page.locator('.welcome')).toBeVisible()
})

test('При сбое основного видео загружается лёгкий MP4, перемотка доступна', async ({ page }) => {
  await page.route('**/road-v.mp4', (r) => r.abort())
  await page.goto(siteUrl())
  const playback = () =>
    page.locator('video').evaluate((el) => {
      const v = el as HTMLVideoElement
      return v.currentSrc.endsWith('/road-v-lite.mp4') && v.videoWidth === 480 && !v.paused
        ? v.currentTime
        : 0
    })
  await expect.poll(playback, { timeout: 13000 }).toBeGreaterThan(0.5)
  await page.getByRole('slider').fill('23')
  await expect.poll(playback, { timeout: 6500 }).toBeGreaterThan(23)
  await page.getByText('Пропустить').click()
  await expect(page.locator('.welcome')).toBeVisible()
})
test('После восстановления сети видео можно загрузить заново без перезагрузки', async ({ page }) => {
  await page.route('**/*.mp4', (r) => r.abort())
  await page.goto(siteUrl())
  await expect(page.getByRole('link', { name: 'Открыть MP4 отдельно' })).toHaveAttribute(
    'href',
    /v-lite\.mp4$/,
  )
  await page.unroute('**/*.mp4')
  await page.getByText('Загрузить снова').click()
  await expect
    .poll(() => page.locator('video').evaluate((v) => (v as HTMLVideoElement).currentTime), {
      timeout: 10000,
    })
    .toBeGreaterThan(0.5)
})
test('Кольцо расходов круглое с записями и без них, поездка в демо, выбор Go и Pro', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('autozar1x-intro-v2', '1'))
  await page.goto(siteUrl())
  await page.getByText('Демо-режим', { exact: true }).click()
  async function checkCircle() {
    await expect(page.locator('.donut')).toBeVisible()
    for (const width of [320, 393, 768, 1280]) {
      await page.setViewportSize({ width, height: 820 })
      for (const selector of ['.donut', '.donut > div']) {
        const box = await page.locator(selector).boundingBox()
        expect(box!.width).toBeGreaterThan(115)
        expect(box!.height).toBe(box!.width)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    await page.setViewportSize({ width: 393, height: 852 })
  }
  await page.getByRole('link', { name: 'Расходы' }).click()
  await checkCircle()
  const modal = page.getByRole('dialog')
  await page.locator('.budget-card').click()
  await expect(modal.locator('.go-plan')).toHaveAttribute('aria-pressed', 'true')
  await expect(modal.locator('.go-plan')).toContainText('199 ₽')
  await expect(modal.locator('.pro-plan')).toContainText('499 ₽')
  await modal.getByLabel('Закрыть').click()
  await page.getByRole('link', { name: 'Обслуживание' }).click()
  await page
    .locator('.planning-tools')
    .getByText(/План поездки/)
    .click()
  await expect(modal.locator('.estimate')).toContainText('86 250 км')
  await expect(modal.locator('.trip-warn')).toBeVisible()
  await modal.getByText('Учитывать обратный путь').click()
  await expect(modal.locator('.trip-warn')).toHaveCount(0)
  await modal.getByLabel('Закрыть').click()
  await page
    .locator('.planning-tools')
    .getByText(/Сервисная книжка/)
    .click()
  await expect(modal.locator('.pro-plan')).toHaveAttribute('aria-pressed', 'true')
  await modal.getByLabel('Закрыть').click()
  await page.evaluate(() => {
    const key = 'autozar1x-guest-v1'
    const garage = JSON.parse(localStorage.getItem(key)!)
    garage.selected = garage.cars[0].id = 'zero-test'
    garage.cars[0].entries = [{ ...garage.cars[0].entries[0], kind: 'mileage', cost: 0, km: 268000 }]
    garage.cars[0].tasks = []
    localStorage.setItem(key, JSON.stringify(garage))
  })
  await page.reload()
  await page.getByRole('link', { name: 'Расходы' }).click()
  await expect(page.locator('.donut strong')).toHaveText('0 ₽')
  await checkCircle()
})

test('Плеер после запрета автозапуска ждёт явного нажатия', async ({ page }) => {
  await page.addInitScript(() => {
    const nativePlay = HTMLMediaElement.prototype.play
    let blocked = true
    HTMLMediaElement.prototype.play = function () {
      if (blocked) {
        blocked = false
        return Promise.reject(new DOMException('Gesture required', 'NotAllowedError'))
      }
      return nativePlay.call(this)
    }
  })
  await page.goto(siteUrl())
  await page.getByLabel('Продолжить просмотр').click()
  await expect
    .poll(() => page.locator('video').evaluate((v) => (v as HTMLVideoElement).currentTime), {
      timeout: 10000,
    })
    .toBeGreaterThan(0.5)
})
test('Если горизонтальное видео зависло без ошибки, плеер сам меняет источник', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  let release!: () => void
  const stuck = new Promise<void>((r) => {
    release = r
  })
  await page.route('**/road-h.mp4', async (route) => {
    await stuck
    await route.abort().catch(() => {})
  })
  try {
    await page.goto(siteUrl(), { waitUntil: 'domcontentloaded' })
    await expect
      .poll(
        () =>
          page.locator('video').evaluate((v) => {
            const video = v as HTMLVideoElement
            return video.currentSrc.endsWith('/road-h-lite.mp4') && video.videoHeight === 480
              ? video.currentTime
              : 0
          }),
        { timeout: 16500 },
      )
      .toBeGreaterThan(0.5)
  } finally {
    release()
  }
})
