import { test, expect, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Демо-режим' })).toBeVisible()
})
async function startDemo(page: Page) {
  await page.getByRole('button', { name: 'Демо-режим' }).click()
  await expect(page.locator('h1')).toHaveText('BMW 320i')
}
async function addCar(page: Page, name: string) {
  const modal = page.getByRole('dialog')
  await modal.locator('[name=name]').fill(name)
  await modal.locator('[name=year]').fill('2020')
  await modal.locator('[name=km]').fill('34000')
  await modal.getByText('Добавить автомобиль', { exact: true }).click()
  await expect(modal).toBeHidden()
}
test('Автомобиль, история, повторное ТО, расходы и экспорт', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  await page.getByText('Добавить свой автомобиль').click()
  await addCar(page, 'Моя Лада')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Моя Лада' })).toBeVisible()
  await expect(page.locator('.metric.lime')).toContainText('34 000')
  await page.getByText('Обновить пробег').click()
  await dialog.locator('input[name=km]').fill('34200')
  await dialog.getByText('Сохранить пробег').click()
  await expect(page.locator('.metric.lime')).toContainText('34 200')
  await page.getByText('Запланировать ТО').click()
  await dialog.locator('[name=title]').fill('Замена масла')
  await dialog.locator('[name=dueKm]').fill('34200')
  await dialog.locator('[name=intervalKm]').fill('10000')
  await dialog.locator('[name=budget]').fill('5400')
  await dialog.getByText('Сохранить напоминание').click()
  await expect(page.locator('.status')).toContainText('Пора на ТО')
  await page.getByText('Замена масла').click()
  await dialog.getByText('Выполнено', { exact: true }).click()
  await dialog.getByText('Отметить выполненным').click()
  await expect(page.locator('.task')).toContainText('Через 10 000 км')
  await expect(page.locator('.metric.blue')).toContainText('5 400')
  await page.getByText('Добавить запись').click()
  await dialog.getByRole('button', { name: 'Ремонт' }).click()
  await dialog.locator('[name=title]').fill('Ремонт двери')
  await dialog.locator('[name=cost]').fill('25000')
  await dialog.getByText('Сохранить запись').click()
  await page.getByRole('link', { name: 'Журнал' }).click()
  await page.getByText('Важные', { exact: true }).click()
  await expect(page.locator('.entry')).toHaveCount(1)
  await page.getByText('Ремонт двери').click()
  await dialog.locator('[name=cost]').fill('24000')
  await dialog.getByText('Сохранить изменения').click()
  await page.getByRole('link', { name: 'Расходы' }).click()
  await expect(page.locator('.donut')).toContainText('29 400')
  await page.getByText('Прогноз и отчёт').click()
  await dialog.getByText('Создать аккаунт для PRO').click()
  await dialog.locator('[name=name]').fill('Водитель')
  await dialog.locator('[name=email]').fill('anna@example.org')
  await dialog.locator('[name=password]').fill('e2e-password')
  await dialog.getByRole('button', { name: 'Создать аккаунт', exact: true }).click()
  await dialog.getByText('Попробовать бесплатно').click()
  await dialog.getByText('Открыть прогноз и отчёт').click()
  const [report] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByText('Выгрузить журнал в CSV').click(),
  ])
  expect(report.suggestedFilename()).toBe('AutoZar1x.csv')
  await dialog.getByLabel('Закрыть').click()
  await page.getByRole('link', { name: 'Гараж' }).click()
  await page.getByText('Добавить авто', { exact: true }).click()
  await addCar(page, 'Honda Civic')
  await page.reload()
  await expect(page.locator('.garage-car')).toHaveCount(2)
  await page.locator('.garage-car').first().getByText('Открыть').click()
  await expect(page.locator('.metric.blue')).toContainText('29 400')
  await page.getByLabel('Профиль').click()
  await dialog.getByText('Выйти').click()
  await expect(page.getByRole('button', { name: 'Демо-режим' })).toBeVisible()
})

test('Телефон — заправка, поиск, удаление и календарь', async ({ page }) => {
  await startDemo(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const modal = page.getByRole('dialog')
  await page.getByText('Добавить запись').click()
  await modal.locator('[name=km]').fill('84750')
  await modal.locator('[name=title]').fill('Заправка трасса')
  await modal.locator('[name=liters]').fill('45')
  await modal.locator('[name=cost]').fill('3050')
  await modal.getByText('Сохранить запись').click()
  await expect(page.locator('.metric.lime')).toContainText('84 750')
  await page.getByRole('link', { name: 'Журнал' }).click()
  await page.getByLabel('Поиск').fill('трасса')
  await expect(page.locator('.entry')).toHaveCount(1)
  await page.locator('.entry').click()
  await modal.getByLabel('Удалить').click()
  await modal.getByRole('button', { name: 'Удалить' }).click()
  await expect(page.locator('.entry')).toHaveCount(0)
  await page.getByRole('link', { name: 'Обслуживание' }).click()
  await page.locator('.task').first().click()
  const [event] = await Promise.all([
    page.waitForEvent('download'),
    modal.getByText(/Добавить в календарь/).click(),
  ])
  expect(event.suggestedFilename()).toBe('AutoZar1x.ics')
})

test('Экраны помещаются в ширину окна', async ({ page }) => {
  await startDemo(page)
  for (const width of [320, 360, 390, 430, 660, 768, 851, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    for (const link of await page.locator('nav a').all()) {
      await link.click()
      const dims = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
      expect(dims[0], width + ' ' + (await link.innerText())).toBeLessThanOrEqual(dims[1])
    }
  }
})

test('Помощник находит работу, пробег с замены и сумму всех ремонтов', async ({ page }) => {
  await startDemo(page)
  const panel = page.locator('.assistant')
  await panel.getByText('Когда меняли деталь?').click()
  await panel.locator('input').fill('масло')
  await expect(panel).toContainText('с тех пор 8 750 км')
  await expect(panel).toContainText('Замена масла и фильтра')
  await panel.getByText('Сколько ушло на ремонт?').click()
  await expect(panel).toContainText('38 100 ₽')
  await panel.getByText('Все ремонты').click()
  await expect(page.locator('.entry')).toHaveCount(2)
})

test('Восстановление гостевого гаража из JSON', async ({ page }) => {
  await startDemo(page)
  const dialog = page.getByRole('dialog')
  await page.getByLabel('Профиль').click()
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByText('Скачать резервную копию').click(),
  ])
  await dialog.getByText('Создать профиль').click()
  await dialog.locator('[name=name]').fill('Сергей')
  await dialog.getByText('Сохранить профиль').click()
  await expect(dialog).toContainText('Сергей')
  await dialog.getByLabel('Закрыть').click()
  await page.getByText('Добавить свой автомобиль').click()
  await addCar(page, 'Honda CR-V')
  await page.getByLabel('Профиль').click()
  await dialog.locator('input[type=file]').setInputFiles(await backup.path())
  await dialog.getByRole('button', { name: 'Восстановить' }).click()
  await expect(page.locator('.welcome')).toBeVisible()
  await startDemo(page)
  await expect(page.locator('header .account')).toContainText('Сергей')
})
