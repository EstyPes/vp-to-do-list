import { Router } from 'express'
import { requireAuth } from './auth.js'
import { findOwnCard, getCard } from './cards.js'
import db from './db.js'

const MAX_TEXT_LENGTH = 200

// This router is mounted at /api, so its paths are:
//   POST   /api/cards/:id/checklist   add an item to a card's checklist
//   PATCH  /api/checklist/:itemId     change an item's text, or tick / untick it
//   DELETE /api/checklist/:itemId     delete an item
// Each one answers with the whole updated card. (Reading the checklist
// doesn't need a route, because every card comes with its checklist.)
const router = Router()

// Returns cleaned-up item text, or sends a 400 error and returns null
function readText(req, res) {
  const text = String(req.body?.text ?? '').trim()
  if (!text) {
    res.status(400).json({ error: 'Checklist item text is required' })
    return null
  }
  if (text.length > MAX_TEXT_LENGTH) {
    res.status(400).json({ error: `Checklist item must be ${MAX_TEXT_LENGTH} characters or fewer` })
    return null
  }
  return text
}

// Finds a checklist item on one of the logged-in user's boards.
// Item -> card -> list -> board -> owner.
function findOwnItem(req, res) {
  const item = db
    .prepare(
      `SELECT checklist_items.* FROM checklist_items
       JOIN cards ON cards.id = checklist_items.card_id
       JOIN lists ON lists.id = cards.list_id
       JOIN boards ON boards.id = lists.board_id
       WHERE checklist_items.id = ? AND boards.user_id = ?`,
    )
    .get(Number(req.params.itemId), req.user.id)
  if (!item) res.status(404).json({ error: 'Checklist item not found' })
  return item
}

// Add an item at the bottom of a card's checklist
router.post('/cards/:id/checklist', requireAuth, (req, res) => {
  const card = findOwnCard(req, res)
  if (!card) return
  const text = readText(req, res)
  if (text === null) return

  db.prepare('INSERT INTO checklist_items (card_id, text) VALUES (?, ?)').run(card.id, text)
  res.status(201).json({ card: getCard(card.id) })
})

// Change an item. Send { text }, { done } or both.
router.patch('/checklist/:itemId', requireAuth, (req, res) => {
  const item = findOwnItem(req, res)
  if (!item) return
  const body = req.body ?? {}
  let { text, done } = item

  if (body.text === undefined && body.done === undefined) {
    return res.status(400).json({ error: 'Nothing to change' })
  }
  if (body.text !== undefined) {
    text = readText(req, res)
    if (text === null) return
  }
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') {
      return res.status(400).json({ error: 'Done must be true or false' })
    }
    done = body.done ? 1 : 0 // SQLite has no true/false type
  }

  db.prepare('UPDATE checklist_items SET text = ?, done = ? WHERE id = ?').run(text, done, item.id)
  res.json({ card: getCard(item.card_id) })
})

// Delete an item
router.delete('/checklist/:itemId', requireAuth, (req, res) => {
  const item = findOwnItem(req, res)
  if (!item) return
  db.prepare('DELETE FROM checklist_items WHERE id = ?').run(item.id)
  res.json({ card: getCard(item.card_id) })
})

export default router
