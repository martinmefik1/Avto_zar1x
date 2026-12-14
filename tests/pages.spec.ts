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

test('GitHub Pages запускается в подкаталоге и сохраняет гараж без API', async ({ page }) => {
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Локальный сервер недоступен.')
  const url = 'http://127.0.0.1:' + address.port + prefix
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('request', (req) => {
    if (req.url().includes('/api/') || !req.url().startsWith(url)) errors.push(req.url())
  })
  await page.goto(url)
  await expect(page.locator('h1')).toHaveText('BMW 320i')
  await expect
    .poll(() => page.locator('.hero img').evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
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
