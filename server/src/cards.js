import { Router } from 'express'
import { requireAuth } from './auth.js'
import db from './db.js'

const MAX_TITLE_LENGTH = 200
const MAX_DESCRIPTION_LENGTH = 5000

// Everything the app needs to show a card. Its labels and checklist live in
// other tables, so SQLite packs them into JSON text that toCard() unpacks.
const CARD_COLUMNS = `
  cards.id, cards.list_id, cards.title, cards.description, cards.due_date,
  cards.position, cards.created_at,
  (SELECT json_group_array(label_id) FROM card_labels WHERE card_id = cards.id) AS label_ids,
  (SELECT json_group_array(json_object('id', id, 'text', text, 'done', done))
   FROM (SELECT * FROM checklist_items WHERE card_id = cards.id ORDER BY id)) AS checklist`

function toCard(row) {
  return {
    ...row,
    label_ids: JSON.parse(row.label_ids),
    checklist: JSON.parse(row.checklist).map((item) => ({ ...item, done: item.done === 1 })),
  }
}

// Reads a card from the database, with its labels and checklist.
// Only call this after checking that the user owns the card.
export function getCard(id) {
  return toCard(db.prepare(`SELECT ${CARD_COLUMNS} FROM cards WHERE id = ?`).get(id))
}

// This router is mounted at /api, so its paths are:
//   GET    /api/boards/:boardId/cards   every card on a board (all lists at once)
//   POST   /api/lists/:listId/cards     add a card to the bottom of a list
//   PATCH  /api/cards/:id               change a card's text, description or due date
//   PATCH  /api/cards/:id/move          move a card within its list or to another list
//   DELETE /api/cards/:id               delete a card
const router = Router()

// Returns cleaned-up card text, or sends a 400 error and returns null
function readTitle(req, res) {
  const title = String(req.body?.title ?? '').trim()
  if (!title) {
    res.status(400).json({ error: 'Card text is required' })
    return null
  }
  if (title.length > MAX_TITLE_LENGTH) {
    res.status(400).json({ error: `Card text must be ${MAX_TITLE_LENGTH} characters or fewer` })
    return null
  }
  return title
}

// True for a real calendar date like 2026-02-28 (but not 2026-02-31)
function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
}

// Checks that the board in the URL belongs to the logged-in user
function findOwnBoard(req, res) {
  const board = db
    .prepare('SELECT id FROM boards WHERE id = ? AND user_id = ?')
    .get(Number(req.params.boardId), req.user.id)
  if (!board) res.status(404).json({ error: 'Board not found' })
  return board
}

// Checks that the list in the URL is on one of the logged-in user's boards
function findOwnList(req, res) {
  const list = db
    .prepare(
      `SELECT lists.id FROM lists
       JOIN boards ON boards.id = lists.board_id
       WHERE lists.id = ? AND boards.user_id = ?`,
    )
    .get(Number(req.params.listId), req.user.id)
  if (!list) res.status(404).json({ error: 'List not found' })
  return list
}

// Finds a card on one of the logged-in user's boards.
// Card -> list -> board -> owner, so we JOIN through all three.
// Also used by labels.js and checklist.js.
export function findOwnCard(req, res) {
  const card = db
    .prepare(
      `SELECT cards.id, cards.list_id, cards.title, cards.description, cards.due_date FROM cards
       JOIN lists ON lists.id = cards.list_id
       JOIN boards ON boards.id = lists.board_id
       WHERE cards.id = ? AND boards.user_id = ?`,
    )
    .get(Number(req.params.id), req.user.id)
  if (!card) res.status(404).json({ error: 'Card not found' })
  return card
}

// All cards on a board, in order. The client groups them by list_id.
router.get('/boards/:boardId/cards', requireAuth, (req, res) => {
  const board = findOwnBoard(req, res)
  if (!board) return

  const cards = db
    .prepare(
      `SELECT ${CARD_COLUMNS} FROM cards
       JOIN lists ON lists.id = cards.list_id
       WHERE lists.board_id = ?
       ORDER BY cards.list_id, cards.position, cards.id`,
    )
    .all(board.id)
    .map(toCard)
  res.json({ cards })
})

// Add a card at the bottom of a list
router.post('/lists/:listId/cards', requireAuth, (req, res) => {
  const list = findOwnList(req, res)
  if (!list) return
  const title = readTitle(req, res)
  if (title === null) return

  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO cards (list_id, title, position)
       VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM cards WHERE list_id = ?))`,
    )
    .run(list.id, title, list.id)
  res.status(201).json({ card: getCard(lastInsertRowid) })
})

// Change a card's text, description and/or due date.
// Send only what should change; anything left out stays as it was.
router.patch('/cards/:id', requireAuth, (req, res) => {
  const found = findOwnCard(req, res)
  if (!found) return
  const body = req.body ?? {}
  let { title, description, due_date: dueDate } = found

  if (body.title === undefined && body.description === undefined && body.due_date === undefined) {
    return res.status(400).json({ error: 'Nothing to change' })
  }
  if (body.title !== undefined) {
    title = readTitle(req, res)
    if (title === null) return
  }
  if (body.description !== undefined) {
    description = String(body.description ?? '').trim()
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return res.status(400).json({
        error: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer`,
      })
    }
  }
  if (body.due_date !== undefined) {
    // null or empty text removes the due date
    dueDate = String(body.due_date ?? '').trim() || null
    if (dueDate && !isRealDate(dueDate)) {
      return res.status(400).json({ error: 'Please enter a valid due date' })
    }
  }

  db.prepare('UPDATE cards SET title = ?, description = ?, due_date = ? WHERE id = ?')
    .run(title, description, dueDate, found.id)
  res.json({ card: getCard(found.id) })
})

// Puts a card at a place in a list, then renumbers that list 0, 1, 2...
// A transaction means either every change is saved or none are.
const moveCard = db.transaction((cardId, listId, index) => {
  const ids = db
    .prepare('SELECT id FROM cards WHERE list_id = ? AND id != ? ORDER BY position, id')
    .all(listId, cardId)
    .map((row) => row.id)
  ids.splice(index, 0, cardId) // an index past the end just means "at the bottom"

  const update = db.prepare('UPDATE cards SET list_id = ?, position = ? WHERE id = ?')
  ids.forEach((id, position) => update.run(listId, position, id))
})

// Move a card. The body is { list_id, index }, where index is how many
// other cards will be above it in that list (0 = top).
router.patch('/cards/:id/move', requireAuth, (req, res) => {
  const found = findOwnCard(req, res)
  if (!found) return

  const { list_id: listId, index } = req.body ?? {}
  if (!Number.isSafeInteger(listId) || !Number.isSafeInteger(index) || index < 0) {
    return res.status(400).json({ error: 'Please choose a valid place for the card' })
  }

  // The new list must be on the same board as the card. We already know that
  // board belongs to the user, so this keeps other users' lists out too.
  const list = db
    .prepare(
      `SELECT id FROM lists
       WHERE id = ? AND board_id = (SELECT board_id FROM lists WHERE id = ?)`,
    )
    .get(listId, found.list_id)
  if (!list) return res.status(404).json({ error: 'List not found' })

  moveCard(found.id, list.id, index)
  res.json({ card: getCard(found.id) })
})

// Delete a card
router.delete('/cards/:id', requireAuth, (req, res) => {
  const found = findOwnCard(req, res)
  if (!found) return
  db.prepare('DELETE FROM cards WHERE id = ?').run(found.id)
  res.json({ ok: true })
})

export default router
