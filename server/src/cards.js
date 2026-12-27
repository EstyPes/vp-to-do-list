import { Router } from 'express'
import { requireAuth } from './auth.js'
import db from './db.js'

const MAX_TITLE_LENGTH = 200
const CARD_COLUMNS = 'cards.id, cards.list_id, cards.title, cards.position, cards.created_at'
const RETURN_CARD = 'RETURNING id, list_id, title, position, created_at'

// This router is mounted at /api, so its paths are:
//   GET    /api/boards/:boardId/cards   every card on a board (all lists at once)
//   POST   /api/lists/:listId/cards     add a card to the bottom of a list
//   PATCH  /api/cards/:id               change a card's text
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
function findOwnCard(req, res) {
  const card = db
    .prepare(
      `SELECT ${CARD_COLUMNS} FROM cards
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
  res.json({ cards })
})

// Add a card at the bottom of a list
router.post('/lists/:listId/cards', requireAuth, (req, res) => {
  const list = findOwnList(req, res)
  if (!list) return
  const title = readTitle(req, res)
  if (title === null) return

  const card = db
    .prepare(
      `INSERT INTO cards (list_id, title, position)
       VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM cards WHERE list_id = ?))
       ${RETURN_CARD}`,
    )
    .get(list.id, title, list.id)
  res.status(201).json({ card })
})

// Change a card's text
router.patch('/cards/:id', requireAuth, (req, res) => {
  const found = findOwnCard(req, res)
  if (!found) return
  const title = readTitle(req, res)
  if (title === null) return

  const card = db.prepare(`UPDATE cards SET title = ? WHERE id = ? ${RETURN_CARD}`).get(title, found.id)
  res.json({ card })
})

// Delete a card
router.delete('/cards/:id', requireAuth, (req, res) => {
  const found = findOwnCard(req, res)
  if (!found) return
  db.prepare('DELETE FROM cards WHERE id = ?').run(found.id)
  res.json({ ok: true })
})

export default router
