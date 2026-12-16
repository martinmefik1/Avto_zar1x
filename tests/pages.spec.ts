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

const accountUrl = 'https://dprtswpgpiooxwqolqvn.supabase.co/functions/v1/account'
test.beforeEach(async ({ page }, info) => {
  await page.route(accountUrl, (r) => r.fulfill({ json: { result: 'ok' } }))
  if (!info.title.startsWith('Согласие на cookie'))
    await page.addInitScript(() => localStorage.setItem('az-cookies-v1', 'no'))
})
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
    if (req.url() === accountUrl) return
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
  await modal.locator('[name=offer]').check()
  await modal.locator('[name=privacy]').check()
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
  await expect(modal.getByText('Данные и резервные копии')).toBeVisible()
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

test('Заставка открывается один раз, звук можно включить и выключить', async ({ page }) => {
  await page.goto(siteUrl())
  const player = page.locator('dialog.signal')
  const film = player.locator('video')
  await expect(player).toBeVisible()
  await expect.poll(() => film.evaluate((v) => (v as HTMLVideoElement).duration)).toBeCloseTo(10, 1)
  await expect(film).toHaveJSProperty('muted', true)
  await player.getByText(/Включить звук|Смотреть со звуком/).click()
  await expect(film).toHaveJSProperty('muted', false)
  await player.getByText('Выключить звук').click()
  await player.getByText('Пропустить').click()
  await page.reload()
  await expect(page.locator('.welcome')).toBeVisible()
  await expect(player).toHaveCount(0)
  await page.locator('.account').click()
  await page.getByText('Смотреть ещё раз').click()
  await expect(player).toBeVisible()
  await player.getByText('Закрыть').click()
  await expect(page.getByText('Смотреть ещё раз')).toBeVisible()
})
test('Если ролик недоступен, логотип и кнопка ведут на главную', async ({ page }) => {
  await page.route('**/launch.mp4', (r) => r.abort())
  await page.goto(siteUrl())
  await expect(page.locator('dialog.signal img')).toBeVisible()
  await page.getByText('Открыть AutoZar1x').click()
  await expect(page.locator('.welcome')).toBeVisible()
})
test('Запрет автовоспроизведения оставляет ручной запуск', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error('blocked'))
  })
  await page.goto(siteUrl())
  await expect(page.getByText('Смотреть со звуком')).toBeVisible()
  await page.getByText('Пропустить').click()
  await expect(page.locator('.welcome')).toBeVisible()
})
test('Минутный таймер защищает только при зависании, до перезагрузки', async ({ page }) => {
  test.setTimeout(85000)
  let release!: () => void
  const bundle = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/site/assets/index-*.js', async (r) => {
    await bundle
    await r.continue()
  })
  await page.goto(siteUrl() + '#useful', { waitUntil: 'commit' })
  await expect(page.locator('#startup strong')).toHaveText('Подгоняем механиков…')
  await expect(page.locator('#startup strong')).toContainText('давление')
  await expect(page.locator('#startup strong')).toContainText('перезагрузите сайт', { timeout: 61500 })
  await expect(page.locator('#startup strong')).toHaveCSS('color', 'rgb(255, 213, 90)')
  release()
  await page.waitForLoadState()
  await expect(page.locator('#root')).toBeHidden()
  await page.locator('#startup a').click()
  await expect(page.locator('.hub-page')).toBeVisible()
  await expect(page.locator('#startup')).toHaveCount(0)
})
test('При ответе VPN вход закрыт, видны инструкции и поддержка', async ({ page }) => {
  await page.route(accountUrl, (r) => r.fulfill({ json: { result: 'vpn' }, status: 403 }))
  await page.goto(siteUrl())
  await expect(page.locator('body')).toContainText('Отключите VPN')
  await expect(page.locator('.welcome')).toHaveCount(0)
  await expect(page.locator('a[href^="mailto:"]').first()).toHaveAttribute('href', /autozar1x.support/)
})
test('Лента, сообщество, полезное и поддержка открываются независимо, крестик возвращает назад', async ({
  page,
}) => {
  await page.goto(siteUrl() + '#feed')
  for (const [path, name] of [
    ['feed', 'Лента новостей'],
    ['community', 'Сообщество'],
    ['useful', 'Полезное'],
    ['support', 'Поддержка'],
  ]) {
    await page.locator('.hub a[href="#' + path + '"]').click()
    await expect(page.locator('h1')).toHaveText(name)
  }
  await expect(page.locator('main')).toContainText('autozar1x.support@gmail.com')
  await page.locator('.account').click()
  const modal = page.getByRole('dialog')
  await modal.getByText('Создать профиль').click()
  await modal.locator('.close').click()
  await expect(modal.getByText('Данные и резервные копии')).toBeVisible()
  await modal.getByText('Тарифы и промокоды').click()
  await modal.getByText(/Год ·/).click()
  await modal.locator('.lite-plan').click()
  await expect(modal.locator('.lite-plan')).toContainText('990')
  await expect(modal.locator('.savings')).toContainText('198')
  await expect(modal.locator('.go-plan')).toContainText('1 990')
  await expect(modal.locator('.pro-plan')).toContainText('4 990')
  await modal.locator('.pro-plan').click()
  await expect(modal.locator('.savings')).toContainText('998')
  await modal.locator('.close').click()
  await modal.locator('.close').click()
  await expect(page.locator('h1')).toHaveText('Поддержка')
})
test('Согласие на cookie, переключение языка и отзыв', async ({ page }) => {
  await page.goto(siteUrl() + '#useful')
  await expect(page.locator('.cookie-float')).toBeVisible()
  expect(await page.evaluate(() => document.cookie)).not.toContain('az_lang')
  await page.locator('.cookie-float .primary').click()
  await page.locator('.account').click()
  await page.locator('.settings-sections').getByText('Язык').click()
  await page.getByText('Беларуская').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'be')
  await expect(page.locator('h1')).toHaveText('Карыснае')
  expect(await page.evaluate(() => document.cookie)).toContain('az_lang=be')
  await page.locator('.account').click()
  await page
    .locator('.settings-sections')
    .getByText(/cookie/)
    .click()
  await page.locator('.cookie-box .secondary').click()
  expect(await page.evaluate(() => document.cookie)).not.toContain('az_lang')
})
test('Кольцо расходов круглое с записями и без них, поездка в демо, выбор Go и Pro', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('autozar1x-intro-v3', '1'))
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
  await expect(modal.locator('.lite-plan')).toContainText('99 ₽')
  await expect(modal.locator('.lite-plan')).toHaveAttribute('aria-pressed', 'true')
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

test('Четыре шины, пять калькуляторов и профиль диагностики', async ({ page }) => {
  await page.goto(siteUrl() + '#useful')
  const w = page.locator('.wheel-grid input')
  for (const [i, n] of [2.4, 2.2, 2.5, 2.1, 2.2, 2.3].entries()) await w.nth(i).fill(String(n))
  await expect(page.locator('.pressure output')).toContainText('0,40 бар')
  await expect(page.locator('.pressure output')).toContainText('0,10 бар')
  await expect(page.locator('.pressure')).toContainText('-0,30 бар')
  await page.getByText('Сбросить замеры').click()
  await expect(w.nth(4)).toHaveValue('')
  const checks: [number[], string][] = [
    [[45, 8, 5], '500 км'],
    [[2800, 100, 100, 3], '1 000 ₽'],
    [[120000, 0, 12], '10 000 ₽'],
    [[205, 55, 16], '631,9 мм'],
    [[60, 20, 80, 10, 10], '400 ₽'],
  ]
  await expect(page.locator('.tool-calc')).toHaveCount(checks.length)
  for (const [j, [values, expected]] of checks.entries()) {
    const tile = page.locator('.tool-calc').nth(j)
    for (const [i, n] of values.entries()) await tile.locator('input').nth(i).fill(String(n))
    await expect(tile.locator('output')).toContainText(expected)
  }
  await page.locator('.tool-author a').click()
  await expect(page.locator('h3').first()).toHaveText('Zar1x · Диагностика VAG')
  await page.locator('.hub [href="#places"]').click()
  await expect(page.getByText('Где выгоднее?')).toBeVisible()
})
