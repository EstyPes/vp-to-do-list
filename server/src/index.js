import express from 'express'
import db from './db.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())

// Simple check that the server and database are working
app.get('/api/health', (req, res) => {
  const row = db.prepare('SELECT 1 AS ok').get()
  res.json({ ok: row.ok === 1 })
})

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`)
})
