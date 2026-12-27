import { Router } from 'express'
import { requireAuth } from './auth.js'
import { findOwnCard, getCard } from './cards.js'
import db from './db.js'

const MAX_NAME_LENGTH = 30
// Each colour has a matching .label-<colour> style in client/src/index.css
const COLORS = ['green', 'yellow', 'orange', 'red', 'purple', 'blue']

// This router is mounted at /api, so its paths are:
//   GET    /api/boards/:boardId/labels      labels on a board
//   POST   /api/boards/:boardId/labels      add a label to a board
//   DELETE /api/labels/:id                  delete a label (and take it off every card)
//   PUT    /api/cards/:id/labels/:labelId   put a label on a card
//   DELETE /api/cards/:id/labels/:labelId   take a label off a card
const router = Router()

// Checks that the board in the URL belongs to the logged-in user
function findOwnBoard(req, res) {
  const board = db
    .prepare('SELECT id FROM boards WHERE id = ? AND user_id = ?')
    .get(Number(req.params.boardId), req.user.id)
  if (!board) res.status(404).json({ error: 'Board not found' })
  return board
}

// Labels on a board
router.get('/boards/:boardId/labels', requireAuth, (req, res) => {
  const board = findOwnBoard(req, res)
  if (!board) return
  const labels = db
    .prepare('SELECT id, board_id, name, color FROM labels WHERE board_id = ? ORDER BY id')
    .all(board.id)
  res.json({ labels })
})

// Add a label to a board
router.post('/boards/:boardId/labels', requireAuth, (req, res) => {
  const board = findOwnBoard(req, res)
  if (!board) return

  const name = String(req.body?.name ?? '').trim()
  const color = req.body?.color
  if (!name) return res.status(400).json({ error: 'Label name is required' })
  if (name.length > MAX_NAME_LENGTH) {
    return res.status(400).json({ error: `Label name must be ${MAX_NAME_LENGTH} characters or fewer` })
  }
  if (!COLORS.includes(color)) {
    return res.status(400).json({ error: 'Please choose one of the label colours' })
  }

  const label = db
    .prepare('INSERT INTO labels (board_id, name, color) VALUES (?, ?, ?) RETURNING id, board_id, name, color')
    .get(board.id, name, color)
  res.status(201).json({ label })
})

// Delete a label. The database takes it off every card too (ON DELETE CASCADE).
router.delete('/labels/:id', requireAuth, (req, res) => {
  const { changes } = db
    .prepare('DELETE FROM labels WHERE id = ? AND board_id IN (SELECT id FROM boards WHERE user_id = ?)')
    .run(Number(req.params.id), req.user.id)
  if (changes === 0) return res.status(404).json({ error: 'Label not found' })
  res.json({ ok: true })
})

// Put a label on a card
router.put('/cards/:id/labels/:labelId', requireAuth, (req, res) => {
  const card = findOwnCard(req, res)
  if (!card) return

  // The label must be from the same board as the card. We already know that
  // board belongs to the user, so this keeps other users' labels out too.
  const label = db
    .prepare('SELECT id FROM labels WHERE id = ? AND board_id = (SELECT board_id FROM lists WHERE id = ?)')
    .get(Number(req.params.labelId), card.list_id)
  if (!label) return res.status(404).json({ error: 'Label not found' })

  // OR IGNORE: adding a label that's already there is fine
  db.prepare('INSERT OR IGNORE INTO card_labels (card_id, label_id) VALUES (?, ?)').run(card.id, label.id)
  res.json({ card: getCard(card.id) })
})

// Take a label off a card
router.delete('/cards/:id/labels/:labelId', requireAuth, (req, res) => {
  const card = findOwnCard(req, res)
  if (!card) return
  db.prepare('DELETE FROM card_labels WHERE card_id = ? AND label_id = ?')
    .run(card.id, Number(req.params.labelId))
  res.json({ card: getCard(card.id) })
})

export default router
