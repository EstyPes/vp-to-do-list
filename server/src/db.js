import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The database file lives in server/data/ (ignored by git).
// Set DB_PATH to use a different file, e.g. for testing.
const dataDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')
const dbPath = process.env.DB_PATH || join(dataDir, 'todo.db')
mkdirSync(dirname(dbPath), { recursive: true })

const db = new Database(dbPath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// Create tables if they don't exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL DEFAULT (unixepoch())
  );

  -- One row per logged-in browser. We store a hash of the token,
  -- so a leaked database can't be used to log in as someone.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS boards (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE INDEX IF NOT EXISTS boards_user ON boards(user_id);

  -- Lists belong to a board. Deleting a board deletes its lists.
  -- position sets the left-to-right order (smallest first).
  CREATE TABLE IF NOT EXISTS lists (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id   INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    position   INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE INDEX IF NOT EXISTS lists_board ON lists(board_id, position);

  -- Cards belong to a list. Deleting a list deletes its cards.
  -- position sets the top-to-bottom order inside the list (smallest first).
  CREATE TABLE IF NOT EXISTS cards (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id    INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    title      TEXT NOT NULL,
    position   INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE INDEX IF NOT EXISTS cards_list ON cards(list_id, position);

  -- Labels belong to a board, so all its cards can share them.
  CREATE TABLE IF NOT EXISTS labels (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    name     TEXT NOT NULL,
    color    TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS labels_board ON labels(board_id);

  -- Which labels are on which cards (one row per card + label pair).
  CREATE TABLE IF NOT EXISTS card_labels (
    card_id  INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    label_id INTEGER NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
    PRIMARY KEY (card_id, label_id)
  );
  CREATE INDEX IF NOT EXISTS card_labels_label ON card_labels(label_id);

  -- The steps in a card's checklist, oldest first. done is 0 or 1.
  CREATE TABLE IF NOT EXISTS checklist_items (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    text    TEXT NOT NULL,
    done    INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS checklist_items_card ON checklist_items(card_id);
`)

// CREATE TABLE IF NOT EXISTS doesn't change a table that already exists,
// so columns added later need this: add the column only if it's missing.
function addColumn(table, column, definition) {
  const exists = db.pragma(`table_info(${table})`).some((c) => c.name === column)
  if (!exists) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
}
addColumn('cards', 'description', "TEXT NOT NULL DEFAULT ''")
addColumn('cards', 'due_date', 'TEXT') // 'YYYY-MM-DD', or NULL for no due date

// Remove sessions that have expired
db.prepare('DELETE FROM sessions WHERE expires_at <= unixepoch()').run()

export default db
