import { useEffect, useState } from 'react'
import { api } from './api.js'
import AuthForm from './AuthForm.jsx'

function App() {
  // undefined = still checking, null = logged out, object = logged in
  const [user, setUser] = useState(undefined)
  const [loadError, setLoadError] = useState('')

  // When the app opens, ask the server if we're already logged in
  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err.status === 401) setUser(null)
        else setLoadError('Could not reach the server. Is it running?')
      })
  }, [])

  async function handleLogout() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  if (loadError) return <p className="app">{loadError}</p>
  if (user === undefined) return <p className="app">Loading…</p>
  if (user === null) return <AuthForm onLoggedIn={setUser} />

  return (
    <>
      <header className="topbar">
        <span className="logo">VP To-Do</span>
        <span className="topbar-right">
          {user.email}
          <button type="button" onClick={handleLogout}>Log out</button>
        </span>
      </header>
      <main className="app">
        <p>You're logged in. Your boards will appear here.</p>
      </main>
    </>
  )
}

export default App
