import cookieParser from 'cookie-parser'
import express from 'express'
import authRouter from './auth.js'
import boardsRouter from './boards.js'
import cardsRouter from './cards.js'
import checklistRouter from './checklist.js'
import db from './db.js'
import labelsRouter from './labels.js'
import listsRouter from './lists.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())
app.use(cookieParser())

// Simple check that the server and database are working
app.get('/api/health', (req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get()
  res.json({ ok: row.ok === 1 })
})

app.use('/api/auth', authRouter)
app.use('/api/boards', boardsRouter)
app.use('/api', listsRouter)
app.use('/api', cardsRouter)
app.use('/api', labelsRouter)
app.use('/api', checklistRouter)

// Any error we didn't handle. Bad requests (like broken JSON) get a 400;
// anything else is logged and gets a generic message.
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: 'Invalid request' })
  }
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server' })
})

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`)
})
