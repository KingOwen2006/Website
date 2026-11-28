import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import type {EmailKind, OrderStatus} from '../../shared/orders.js'

export type StoredOrder = {id: string; status: OrderStatus; tracking: string; delivered: number | null}
export type Job = {id: number; order_id: string; kind: EmailKind; state: string; due: number; sent: number | null}
export function openOrderStore(directory = resolve(process.cwd(), '.private-orders')) {
  mkdirSync(directory, {recursive: true, mode: 0o700})
  const db = new DatabaseSync(resolve(directory, 'orders.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, status TEXT NOT NULL, tracking TEXT NOT NULL DEFAULT '', delivered INTEGER);
    CREATE TABLE IF NOT EXISTS emails (id INTEGER PRIMARY KEY, order_id TEXT NOT NULL, kind TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending', due INTEGER NOT NULL, sent INTEGER, UNIQUE(order_id, kind));`)
  // SMTP may have accepted a message before an interrupted process saved its result.
  // Require review instead of silently sending that message twice.
  db.prepare("UPDATE emails SET state='needs_review' WHERE state='sending'").run()
  const get = (key: string) => (db.prepare('SELECT value FROM settings WHERE key=?').get(key) as {value: string} | undefined)?.value
  const set = (key: string, value: string) => { db.prepare('INSERT OR REPLACE INTO settings VALUES (?,?)').run(key, value) }
  const order = (id: string) => db.prepare('SELECT * FROM orders WHERE id=?').get(id) as StoredOrder | undefined
  const enqueue = (id: string, kind: EmailKind, due: number) => {
    db.prepare('INSERT OR IGNORE INTO emails (order_id,kind,due) VALUES (?,?,?)').run(id, kind, due)
  }
  return {
    db, get, set, order, enqueue,
    register(id: string, notify: boolean, now: number) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const exists = order(id)
        if (!exists) {
          db.prepare("INSERT INTO orders (id,status) VALUES (?,'placed')").run(id)
          if (notify) enqueue(id, 'placed', now)
        }
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
    },
    advance(id: string, status: OrderStatus, tracking: string, now: number) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const current = order(id)
        if (!current) throw new Error('Order has not been synced')
        const ranks = {placed: 0, dispatched: 1, out_for_delivery: 2, delivered: 3}
        if (ranks[status] < ranks[current.status]) throw new Error('Delivery status cannot move backwards after notifying a customer')
        const delivered = status === 'delivered' ? current.delivered ?? now : current.delivered
        db.prepare('UPDATE orders SET status=?,tracking=?,delivered=? WHERE id=?').run(status, tracking, delivered, id)
        if (status !== current.status) enqueue(id, status, now)
        if (status === 'delivered') enqueue(id, 'feedback', delivered! + 48 * 60 * 60 * 1000)
        db.exec('COMMIT')
      } catch (error) { db.exec('ROLLBACK'); throw error }
    },
    jobs(id: string) { return db.prepare('SELECT * FROM emails WHERE order_id=? ORDER BY due,id').all(id) as Job[] },
    due(now: number) { return db.prepare("SELECT * FROM emails WHERE state='pending' AND due<=? ORDER BY due,id LIMIT 20").all(now) as Job[] },
    mark(id: number, state: string, sent: number | null = null) { db.prepare('UPDATE emails SET state=?,sent=? WHERE id=?').run(state, sent, id) },
    close() { db.close() },
  }
}
