import { Router } from 'express'
import { requireAuth } from './auth.js'
import db from './db.js'

const MAX_TITLE_LENGTH = 100

const router = Router()

// Every route here needs a logged-in user
router.use(requireAuth)

// Returns a cleaned-up title, or sends a 400 error and returns null
function readTitle(req, res) {
  const title = String(req.body?.title ?? '').trim()
  if (!title) {
    res.status(400).json({ error: 'Board name is required' })
    return null
  }
  if (title.length > MAX_TITLE_LENGTH) {
    res.status(400).json({ error: `Board name must be ${MAX_TITLE_LENGTH} characters or fewer` })
    return null
  }
  return title
}

// Finds a board that belongs to the logged-in user.
// Someone else's board gets the same "not found" as a missing one,
// so it doesn't reveal which boards exist.
function findOwnBoard(req, res) {
  const board = db
    .prepare('SELECT id, title, created_at FROM boards WHERE id = ? AND user_id = ?')
    .get(Number(req.params.id), req.user.id)
  if (!board) res.status(404).json({ error: 'Board not found' })
  return board
}

// List my boards, newest first
router.get('/', (req, res) => {
  const boards = db
    .prepare('SELECT id, title, created_at FROM boards WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.user.id)
  res.json({ boards })
})

// Create a board
router.post('/', (req, res) => {
  const title = readTitle(req, res)
  if (title === null) return

  const board = db
    .prepare('INSERT INTO boards (user_id, title) VALUES (?, ?) RETURNING id, title, created_at')
    .get(req.user.id, title)
  res.status(201).json({ board })
})

// Get one board
router.get('/:id', (req, res) => {
  const board = findOwnBoard(req, res)
  if (board) res.json({ board })
})

// Rename a board
router.patch('/:id', (req, res) => {
  if (!findOwnBoard(req, res)) return
  const title = readTitle(req, res)
  if (title === null) return

  const board = db
    .prepare('UPDATE boards SET title = ? WHERE id = ? AND user_id = ? RETURNING id, title, created_at')
    .get(title, Number(req.params.id), req.user.id)
  res.json({ board })
})

// Delete a board
router.delete('/:id', (req, res) => {
  if (!findOwnBoard(req, res)) return
  db.prepare('DELETE FROM boards WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id)
  res.json({ ok: true })
})

export default router
