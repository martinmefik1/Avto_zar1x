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

test('GitHub Pages запускается в подкаталоге и сохраняет гараж без API', async ({ page }) => {
  const url = siteUrl()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('request', (req) => {
    if (req.url().includes('/api/') || !req.url().startsWith(url)) errors.push(req.url())
  })
  await page.goto(url)
  await expect(page.getByRole('button', { name: 'Демо-режим' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('BMW')
  await expect(page.locator('.hero, .metric, .car-image, nav')).toHaveCount(0)
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(12, 13, 15)')
  await page.getByText('Добавить свой автомобиль').click()
  const modal = page.getByRole('dialog')
  await modal.locator('[name=name]').fill('Toyota Camry')
  await modal.locator('[name=year]').fill('2020')
  await modal.locator('[name=km]').fill('30100')
  await modal.getByText('Добавить автомобиль', { exact: true }).click()
  await page.getByText('Обновить пробег').click()
  await modal.locator('[name=km]').fill('30200')
  await modal.getByText('Сохранить пробег').click()
  await page.reload()
  await expect(page.locator('h1')).toHaveText('Toyota Camry')
  await expect(page.locator('.metric.lime')).toContainText('30 200')
  await page.getByLabel('Профиль').click()
  await expect(modal.getByText('Создать аккаунт')).toHaveCount(0)
  await expect(modal.getByText('Скачать резервную копию')).toBeVisible()
  await modal.getByText('О подписке PRO').click()
  await expect(modal).toContainText('На GitHub Pages')
  await modal.getByText('Вернуться').click()
  await page.getByRole('link', { name: 'Журнал' }).click()
  await page.reload()
  await expect(page.locator('.entry').first()).toContainText('30 200')
  expect(errors).toEqual([])
})

test('Профиль сохраняется при замене демо, а его удаление не затрагивает автомобиль', async ({
  page,
}) => {
  await page.goto(siteUrl())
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
  await modal.locator('[name=name]').fill('BMW 320i')
  await modal.locator('[name=year]').fill('2020')
  await modal.locator('[name=km]').fill('54000')
  await modal.getByText('Добавить автомобиль', { exact: true }).click()
  await expect(demo).toHaveCount(0)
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
