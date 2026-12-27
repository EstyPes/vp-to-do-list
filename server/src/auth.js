import { Router } from 'express'
import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto'
import { promisify } from 'node:util'
import db from './db.js'

const scrypt = promisify(scryptCallback)

const SESSION_COOKIE = 'session'
const SESSION_DAYS = 30
const MIN_PASSWORD_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// ---------- Passwords ----------

// Store passwords as "salt:hash" using scrypt, never as plain text
async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await scrypt(password, salt, 64)
  return `${salt.toString('hex')}:${hash.toString('hex')}`
}

async function verifyPassword(password, stored) {
  const [saltHex, hashHex] = stored.split(':')
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

// Used when the email doesn't exist, so the response takes the same time
// and doesn't reveal which emails have accounts
const DUMMY_HASH = await hashPassword('not-a-real-password')

// ---------- Sessions ----------

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function startSession(res, userId) {
  const token = randomBytes(32).toString('hex')
  const maxAgeMs = SESSION_DAYS * 24 * 60 * 60 * 1000
  const expiresAt = Math.floor((Date.now() + maxAgeMs) / 1000)

  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), userId, expiresAt)

  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true, // page JavaScript can't read it
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: maxAgeMs,
  })
}

// Middleware: only lets the request through if the user is logged in.
// Sets req.user = { id, email }.
export function requireAuth(req, res, next) {
  const token = req.cookies[SESSION_COOKIE]
  if (token) {
    const user = db.prepare(`
      SELECT users.id, users.email
      FROM sessions JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ? AND sessions.expires_at > unixepoch()
    `).get(hashToken(token))

    if (user) {
      req.user = user
      return next()
    }
  }
  res.status(401).json({ error: 'Please log in' })
}

// ---------- Routes ----------

function readCredentials(body) {
  const email = String(body?.email ?? '').trim().toLowerCase()
  const password = String(body?.password ?? '')
  return { email, password }
}

const router = Router()

router.post('/signup', async (req, res) => {
  const { email, password } = readCredentials(req.body)

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' })
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    })
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists' })
  }

  const passwordHash = await hashPassword(password)
  const { lastInsertRowid: userId } = db
    .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
    .run(email, passwordHash)

  startSession(res, userId)
  res.status(201).json({ user: { id: Number(userId), email } })
})

router.post('/login', async (req, res) => {
  const { email, password } = readCredentials(req.body)

  const user = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?').get(email)
  const passwordOk = await verifyPassword(password, user ? user.password_hash : DUMMY_HASH)

  if (!user || !passwordOk) {
    return res.status(401).json({ error: 'Incorrect email or password' })
  }

  startSession(res, user.id)
  res.json({ user: { id: user.id, email: user.email } })
})

router.post('/logout', (req, res) => {
  const token = req.cookies[SESSION_COOKIE]
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
  }
  res.clearCookie(SESSION_COOKIE)
  res.json({ ok: true })
})

// Who is logged in? Used by the app when it first loads.
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

export default router
