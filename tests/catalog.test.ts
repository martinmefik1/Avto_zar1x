import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalogMedia } from '../shared/model.ts'
import type { Makes } from '../src/catalog.ts'
import { exact, matches, mediaKey } from '../src/catalog.ts'

test('У каждой модели есть поколения с уникальными названиями и допустимыми годами', () => {
  const vehicles: Makes = JSON.parse(readFileSync('public/catalog/vehicles-v1.json', 'utf8'))
  for (const [make, models] of Object.entries(vehicles)) {
    assert.ok(make.length <= 48)
    for (const [model, gens] of Object.entries(models)) {
      assert.ok(model.length <= 64 && gens.length, make + ' ' + model)
      assert.equal(new Set(gens.map((g) => g[0])).size, gens.length, make + ' ' + model)
      for (const [name, from, to] of gens) {
        assert.ok(name.length > 0 && name.length <= 96, name)
        assert.ok(from >= 1886 && (to === null || to >= from), name)
      }
    }
  }
})

test('Каталог принимает только допустимые фото и цвета из указанных источников', () => {
  const media = JSON.parse(readFileSync('public/catalog/media-v1.json', 'utf8'))
  for (const item of Object.values(media)) {
    const data = catalogMedia.parse(item)
    assert.ok(data.image && (data.source || data.photoSource))
    assert.equal(new Set(data.colors.map((p) => p.name)).size, data.colors.length)
  }
  assert.equal(
    catalogMedia.safeParse({ image: 'https://example.org/car.jpg', colors: [] }).success,
    false,
  )
  assert.equal(media.audi_a4_2012.colors.length, 8)
  assert.ok(
    media['skoda_octavia-2017-2021'].colors.some(
      (p: { name: string; image?: string }) => p.name === 'Race Blue' && p.image,
    ),
  )
})

test('Подсказки учитывают кириллицу, диакритику и год пересечения поколений', () => {
  const vehicles: Makes = JSON.parse(readFileSync('public/catalog/vehicles-v1.json', 'utf8'))
  const makes = Object.keys(vehicles)
  assert.equal(matches(makes, 'SK')[0], 'Škoda')
  assert.equal(exact(makes, 'шкода'), 'Škoda')
  assert.equal(exact(Object.keys(vehicles['Škoda']), 'Октавия'), 'Octavia')
  assert.equal(exact(Object.keys(vehicles.Audi), 'Октавия'), '')
  assert.notEqual(mediaKey('Škoda', 'Octavia', 2012, 2004), mediaKey('Škoda', 'Octavia', 2012, 2012))
})
