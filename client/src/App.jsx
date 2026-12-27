import { useEffect, useState } from 'react'
import { api } from './api.js'
import AuthForm from './AuthForm.jsx'
import BoardPage from './BoardPage.jsx'
import BoardsPage from './BoardsPage.jsx'

// Pages are chosen by the part of the URL after #:
//   #/           -> all boards
//   #/boards/5   -> board 5
function useHash() {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}

function App() {
  // undefined = still checking, null = logged out, object = logged in
  const [user, setUser] = useState(undefined)
  const [loadError, setLoadError] = useState('')
  const hash = useHash()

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
    window.location.hash = '#/'
  }

  if (loadError) return <p className="app">{loadError}</p>
  if (user === undefined) return <p className="app">Loading…</p>
  if (user === null) return <AuthForm onLoggedIn={setUser} />

  const boardMatch = hash.match(/^#\/boards\/(\d+)$/)

  return (
    <>
      <header className="topbar">
        <a className="logo" href="#/">VP To-Do</a>
        <span className="topbar-right">
          {user.email}
          <button type="button" onClick={handleLogout}>Log out</button>
        </span>
      </header>
      {boardMatch ? (
        // key makes React start fresh when switching boards
        <BoardPage key={boardMatch[1]} boardId={boardMatch[1]} />
      ) : (
        <BoardsPage />
      )}
    </>
  )
}

export default App
