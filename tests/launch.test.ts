import test from 'node:test'
import assert from 'node:assert/strict'
import { aliasKey, aliasTag, reserved } from '../src/aliases.ts'
import { planFor, planPrice, planLimits } from '../shared/model.ts'

test('Единое написание имени, резерв владельца и уникальные псевдонимы', async () => {
  for (const s of ['ЗАРИКС', 'Zar1x', 'Zаr1х', 'ＺＡＲ１Ｘ', 'zа_r1_x', 'Zarix', 'ZAR\u200b1X', 'OWNER'])
    assert.ok(reserved(s), s)
  assert.equal(aliasKey('Алексей'), aliasKey('аЛЕКСЕЙ'))
  assert.equal(await aliasTag('МОТО_123'), await aliasTag('мото123'))
  assert.notEqual(await aliasTag('Mikhail'), await aliasTag('Nikolay'))
  assert.equal(reserved('zarina'), false)
})
test('Лайт следует за Go и Pro и вовремя истекает', () => {
  const t = Date.now(),
    account = { liteUntil: t + 300, goUntil: t + 200, proUntil: t + 100 }
  for (const [delta, plan] of [
    [0, 'Pro'],
    [100, 'Go'],
    [200, 'Lite'],
    [300, 'Free'],
  ] as const)
    assert.equal(planFor(account, t + delta), plan)
  assert.equal(planPrice.Lite, 99)
  assert.equal(planLimits.Lite, 1)
})
