import {createHmac} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {neon} from '@neondatabase/serverless'
import {COOLDOWN_MS} from './login-policy.js'

type Attempt = {attempts: number; expires: number}
let local: DatabaseSync | undefined
let ready: Promise<unknown> | undefined
function localDb() {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') throw new Error('Private login database is required')
  if (!local) {
    const directory = resolve(process.cwd(), '.private-orders')
    mkdirSync(directory, {recursive: true})
    local = new DatabaseSync(resolve(directory, 'admin-security.sqlite'))
    local.exec('CREATE TABLE IF NOT EXISTS admin_login_attempts (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires BIGINT NOT NULL, alert_claim BIGINT NOT NULL DEFAULT 0, alerted INTEGER NOT NULL DEFAULT 0)')
  }
  return local
}
async function sqlClient() {
  const url = process.env.ADMIN_DATABASE_URL || process.env.Admin_DATABASE_URL || process.env.DATABASE_URL
  if (!url) return null
  const sql = neon(url)
  ready ??= sql`CREATE TABLE IF NOT EXISTS admin_login_attempts (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires BIGINT NOT NULL, alert_claim BIGINT NOT NULL DEFAULT 0, alerted INTEGER NOT NULL DEFAULT 0)`.catch((error: unknown) => {ready = undefined; throw error})
  await ready
  return sql
}
export function clientKey(address: string) {
  if (!process.env.SESSION_SECRET) throw new Error('Missing session configuration')
  return createHmac('sha256', process.env.SESSION_SECRET).update(`admin-login:${address}`).digest('hex')
}
export async function reserveAttempt(key: string, now = Date.now()): Promise<Attempt> {
  const sql = await sqlClient()
  const expires = now + COOLDOWN_MS
  if (sql) {
    await sql`DELETE FROM admin_login_attempts WHERE expires < ${now - 86400000}`
    const rows = await sql`INSERT INTO admin_login_attempts (key, attempts, expires) VALUES (${key}, 1, ${expires})
      ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN admin_login_attempts.expires <= ${now} THEN 1 ELSE LEAST(admin_login_attempts.attempts + 1, 4) END,
      expires = CASE WHEN admin_login_attempts.expires <= ${now} THEN ${expires} ELSE admin_login_attempts.expires END,
      alerted = CASE WHEN admin_login_attempts.expires <= ${now} THEN 0 ELSE admin_login_attempts.alerted END,
      alert_claim = CASE WHEN admin_login_attempts.expires <= ${now} THEN 0 ELSE admin_login_attempts.alert_claim END
      RETURNING attempts, expires`
    return {attempts: Number(rows[0].attempts), expires: Number(rows[0].expires)}
  }
  const db = localDb()
  db.prepare('DELETE FROM admin_login_attempts WHERE expires < ?').run(now - 86400000)
  return db.prepare(`INSERT INTO admin_login_attempts (key, attempts, expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET
    attempts=CASE WHEN expires<=? THEN 1 ELSE MIN(attempts+1,4) END,
    alerted=CASE WHEN expires<=? THEN 0 ELSE alerted END,
    alert_claim=CASE WHEN expires<=? THEN 0 ELSE alert_claim END,
    expires=CASE WHEN expires<=? THEN ? ELSE expires END RETURNING attempts,expires`).get(key,expires,now,now,now,now,expires) as Attempt
}
export async function clearAttempts(key: string) {
  const sql = await sqlClient()
  if (sql) await sql`DELETE FROM admin_login_attempts WHERE key=${key}`
  else localDb().prepare('DELETE FROM admin_login_attempts WHERE key=?').run(key)
}
export async function claimAlert(key: string, now = Date.now()) {
  const sql = await sqlClient()
  if (sql) return (await sql`UPDATE admin_login_attempts SET alert_claim=${now} WHERE key=${key} AND alerted=0 AND alert_claim<${now - 60000} RETURNING key`).length > 0
  return Boolean(localDb().prepare('UPDATE admin_login_attempts SET alert_claim=? WHERE key=? AND alerted=0 AND alert_claim<? RETURNING key').get(now,key,now-60000))
}
export async function markAlertSent(key: string) {
  const sql = await sqlClient()
  if (sql) await sql`UPDATE admin_login_attempts SET alerted=1 WHERE key=${key}`
  else localDb().prepare('UPDATE admin_login_attempts SET alerted=1 WHERE key=?').run(key)
}
