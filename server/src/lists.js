import { Router } from 'express'
import { requireAuth } from './auth.js'
import db from './db.js'

const MAX_TITLE_LENGTH = 100
const LIST_COLUMNS = 'lists.id, lists.board_id, lists.title, lists.position, lists.created_at'

// This router is mounted at /api, so its paths are:
//   GET    /api/boards/:boardId/lists   lists on a board
//   POST   /api/boards/:boardId/lists   add a list to a board
//   PATCH  /api/lists/:id               rename a list
//   DELETE /api/lists/:id               delete a list
const router = Router()

// Returns a cleaned-up title, or sends a 400 error and returns null
function readTitle(req, res) {
  const title = String(req.body?.title ?? '').trim()
  if (!title) {
    res.status(400).json({ error: 'List name is required' })
    return null
  }
  if (title.length > MAX_TITLE_LENGTH) {
    res.status(400).json({ error: `List name must be ${MAX_TITLE_LENGTH} characters or fewer` })
    return null
  }
  return title
}

// Checks that the board in the URL belongs to the logged-in user.
// Someone else's board gets "not found", just like in boards.js.
function findOwnBoard(req, res) {
  const board = db
    .prepare('SELECT id FROM boards WHERE id = ? AND user_id = ?')
    .get(Number(req.params.boardId), req.user.id)
  if (!board) res.status(404).json({ error: 'Board not found' })
  return board
}

// Finds a list whose board belongs to the logged-in user.
// The JOIN checks who owns the list's board.
function findOwnList(req, res) {
  const list = db
    .prepare(
      `SELECT ${LIST_COLUMNS} FROM lists
       JOIN boards ON boards.id = lists.board_id
       WHERE lists.id = ? AND boards.user_id = ?`,
    )
    .get(Number(req.params.id), req.user.id)
  if (!list) res.status(404).json({ error: 'List not found' })
  return list
}

// Lists on a board, left to right
router.get('/boards/:boardId/lists', requireAuth, (req, res) => {
  const board = findOwnBoard(req, res)
  if (!board) return

  const lists = db
    .prepare(`SELECT ${LIST_COLUMNS} FROM lists WHERE board_id = ? ORDER BY position, id`)
    .all(board.id)
  res.json({ lists })
})

// Add a list at the right-hand end of a board
router.post('/boards/:boardId/lists', requireAuth, (req, res) => {
  const board = findOwnBoard(req, res)
  if (!board) return
  const title = readTitle(req, res)
  if (title === null) return

  const list = db
    .prepare(
      `INSERT INTO lists (board_id, title, position)
       VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM lists WHERE board_id = ?))
       RETURNING id, board_id, title, position, created_at`,
    )
    .get(board.id, title, board.id)
  res.status(201).json({ list })
})

// Rename a list
router.patch('/lists/:id', requireAuth, (req, res) => {
  const found = findOwnList(req, res)
  if (!found) return
  const title = readTitle(req, res)
  if (title === null) return

  const list = db
    .prepare('UPDATE lists SET title = ? WHERE id = ? RETURNING id, board_id, title, position, created_at')
    .get(title, found.id)
  res.json({ list })
})

// Delete a list
router.delete('/lists/:id', requireAuth, (req, res) => {
  const found = findOwnList(req, res)
  if (!found) return
  db.prepare('DELETE FROM lists WHERE id = ?').run(found.id)
  res.json({ ok: true })
})

export default router
