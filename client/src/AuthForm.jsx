import { useState } from 'react'
import { api } from './api.js'

// Decorative sticky notes. Each has a position, a tilt and a colour.
// They are only decoration, so screen readers skip them (aria-hidden).
const LOGIN_NOTES = [
  { text: 'Buy groceries', left: '8%', top: '9%', tilt: -6, bg: '#fff7d6', bar: '#f5cd47', barWidth: '70%' },
  { text: 'Plan the trip', left: '50%', top: '6%', tilt: 5, bg: '#e9f2ff', bar: '#579dff', barWidth: '60%' },
  { text: 'Finish essay', left: '22%', top: '38%', tilt: 3, bg: '#dcfff1', bar: '#4bce97', barWidth: '50%' },
  { text: 'Water the plants', left: '60%', top: '44%', tilt: -5, bg: '#ffeceb', bar: '#f87168', barWidth: '45%' },
  { text: 'Call grandma', left: '6%', top: '72%', tilt: -4, bg: '#f3f0ff', bar: '#9f8fef', barWidth: '40%' },
  { text: 'Pack lunch', left: '46%', top: '76%', tilt: 6, bg: '#fff3eb', bar: '#fea362', barWidth: '55%' },
]

// On the sign-up page the notes are ticked off and crossed out
const SIGNUP_NOTES = [
  { text: 'Buy groceries', left: '10%', top: '10%', tilt: 5, bg: '#fff7d6' },
  { text: 'Finish essay', left: '48%', top: '28%', tilt: -4, bg: '#dcfff1' },
  { text: 'Plan the trip', left: '14%', top: '50%', tilt: -6, bg: '#e9f2ff' },
  { text: 'Call grandma', left: '44%', top: '74%', tilt: 4, bg: '#f3f0ff' },
]

const SIGNUP_STEPS = [
  { title: 'Make a board', text: 'One for each project or goal.' },
  { title: 'Add lists', text: 'To do, Doing, Done.' },
  { title: 'Fill them with cards', text: 'And enjoy moving them along.' },
]

function Logo({ size }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32">
      <rect x="2" y="2" width="28" height="28" rx="8" fill="#240d78" />
      <rect x="8" y="8" width="6" height="16" rx="2" fill="#fff" />
      <rect x="18" y="8" width="6" height="10" rx="2" fill="#fff" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="10" fill="#22a06b" />
      <path d="M6 10l3 3 5-6" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

function Notes({ notes, done }) {
  return (
    <div className="auth-notes" aria-hidden="true">
      {notes.map((note) => (
        <div
          key={note.text}
          className={done ? 'auth-note done' : 'auth-note'}
          style={{ left: note.left, top: note.top, rotate: `${note.tilt}deg`, background: note.bg }}
        >
          {done && <CheckIcon />}
          {note.text}
          {!done && <span className="auth-note-bar" style={{ width: note.barWidth, background: note.bar }} />}
        </div>
      ))}
    </div>
  )
}

// One form that switches between "Log in" and "Sign up"
function AuthForm({ onLoggedIn }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isSignup = mode === 'signup'

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const { user } = await api(`/auth/${mode}`, {
        method: 'POST',
        body: { email, password },
      })
      onLoggedIn(user)
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  function switchMode() {
    setMode(isSignup ? 'login' : 'signup')
    setError('')
  }

  // The email and password fields are the same on both pages
  const fields = (
    <>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
      </label>

      <label>
        Password
        <input
          type="password"
          autoComplete={isSignup ? 'new-password' : 'current-password'}
          placeholder={isSignup ? 'Choose a password' : 'Your password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={isSignup ? 8 : undefined}
          required
        />
        {isSignup && <span className="hint">At least 8 characters</span>}
      </label>

      {error && <p className="error" role="alert">{error}</p>}

      <button type="submit" className="auth-submit" disabled={submitting}>
        {submitting ? 'Please wait…' : isSignup ? 'Sign up' : 'Log in'}
      </button>
    </>
  )

  if (!isSignup) {
    return (
      <div className="auth-page">
        <Notes notes={LOGIN_NOTES} />
        <div className="auth-side">
          <form className="auth-card" onSubmit={handleSubmit}>
            <div className="auth-heading">
              <Logo size={52} />
              <h1>Let&apos;s get organized</h1>
              <p>Good to see you again.</p>
            </div>
            {fields}
            <p className="switch">
              New here?{' '}
              <button type="button" className="link" onClick={switchMode}>
                Create an account
              </button>
            </p>
          </form>
        </div>
      </div>
    )
  }

  // Sign up: mirrored layout (form left, notes right) with a "3 steps" panel
  return (
    <div className="auth-page signup">
      <div className="auth-side wide">
        <div className="auth-card signup-card">
          <div className="signup-steps">
            <div className="signup-brand">
              <Logo size={26} />
              VP To-Do
            </div>
            <p className="signup-title">Three steps to a clearer head</p>
            <ol>
              {SIGNUP_STEPS.map((step, index) => (
                <li key={step.title}>
                  <span className="step-number" aria-hidden="true">{index + 1}</span>
                  <span>
                    <b>{step.title}</b>
                    <br />
                    <span className="step-text">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <form className="signup-form" onSubmit={handleSubmit}>
            <div>
              <h1>Create your account</h1>
              <p className="muted">It only takes a moment.</p>
            </div>
            {fields}
            <p className="switch">
              Already a member?{' '}
              <button type="button" className="link" onClick={switchMode}>
                Log in
              </button>
            </p>
          </form>
        </div>
      </div>
      <Notes notes={SIGNUP_NOTES} done />
    </div>
  )
}

export default AuthForm
