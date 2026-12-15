// This separate process only seeds the disposable in-memory browser test database.
if (process.env.DATABASE_PATH !== ':memory:') throw Error('Use an isolated database')
const { issue } = await import('../server/promo.ts')
const { writeFileSync } = await import('node:fs')
;(await import('node:fs')).mkdirSync('data', { recursive: true })
writeFileSync('data/local-code.txt', issue('Pro', 30, 1), { mode: 0o600 })
await import('../server/index.ts')
