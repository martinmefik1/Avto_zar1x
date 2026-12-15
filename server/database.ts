import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const path = process.env.DATABASE_PATH || 'data/garage.sqlite'
mkdirSync(dirname(path), { recursive: true })
export const db = new DatabaseSync(path)
db.exec(`
 PRAGMA journal_mode=WAL;
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,
  salt TEXT NOT NULL, password TEXT NOT NULL, garage TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
  trial_used INTEGER NOT NULL DEFAULT 0, pro_until INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(
  hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
 CREATE TABLE IF NOT EXISTS payments(
  ref TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id TEXT UNIQUE,price INTEGER NOT NULL,created INTEGER NOT NULL,confirmed INTEGER);
 CREATE TABLE IF NOT EXISTS promotions(
  hash TEXT PRIMARY KEY, tier TEXT NOT NULL CHECK(tier IN ('Go','Pro')), days INTEGER NOT NULL CHECK(days BETWEEN 1 AND 365),
  expires INTEGER NOT NULL, remaining INTEGER NOT NULL CHECK(remaining>=0));
 CREATE TABLE IF NOT EXISTS redemptions(
  hash TEXT NOT NULL REFERENCES promotions(hash),user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(hash,user_id));
 CREATE INDEX IF NOT EXISTS redemptions_users ON redemptions(user_id);
`)
if (!db.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='go_until'").get())
  db.exec('ALTER TABLE users ADD COLUMN go_until INTEGER NOT NULL DEFAULT 0')
export const DAY = 86400000
export function userById(id: number) {
  return db
    .prepare('SELECT id,name,email,garage,version,trial_used,pro_until,go_until FROM users WHERE id=?')
    .get(id) as
    | {
        id: number
        name: string
        email: string
        garage: string
        version: number
        trial_used: number
        pro_until: number
        go_until: number
      }
    | undefined
}
export type User = NonNullable<ReturnType<typeof userById>>
export class Problem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
