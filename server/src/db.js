import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The database file lives in server/data/ (ignored by git)
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
mkdirSync(dataDir, { recursive: true })

const db = new Database(join(dataDir, 'todo.db'))
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

export default db
