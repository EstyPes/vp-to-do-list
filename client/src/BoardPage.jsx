import { useEffect, useState } from 'react'
import { api } from './api.js'
import InlineEdit from './InlineEdit.jsx'

// One board. Lists and cards will go here in the next steps.
function BoardPage({ boardId }) {
  const [board, setBoard] = useState(null)
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(false)

  useEffect(() => {
    api(`/boards/${boardId}`)
      .then((data) => setBoard(data.board))
      .catch((err) => setError(err.message))
  }, [boardId])

  async function handleRename(title) {
    setRenaming(false)
    setError('')
    try {
      const data = await api(`/boards/${boardId}`, { method: 'PATCH', body: { title } })
      setBoard(data.board)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete the board "${board.title}"? This can't be undone.`)) return
    try {
      await api(`/boards/${boardId}`, { method: 'DELETE' })
      window.location.hash = '#/'
    } catch (err) {
      setError(err.message)
    }
  }

  if (!board) {
    return (
      <main className="app">
        <a href="#/">← All boards</a>
        {error ? <p className="error">{error}</p> : <p>Loading…</p>}
      </main>
    )
  }

  return (
    <main className="app">
      <a href="#/">← All boards</a>

      <div className="board-header">
        {renaming ? (
          <InlineEdit
            className="board-title-input"
            value={board.title}
            ariaLabel="Board name"
            onSave={handleRename}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <h2>
            <button
              type="button"
              className="board-title"
              title="Click to rename"
              onClick={() => setRenaming(true)}
            >
              {board.title}
            </button>
          </h2>
        )}
        <button type="button" className="danger" onClick={handleDelete}>Delete board</button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <p className="muted">Lists will appear here.</p>
    </main>
  )
}

export default BoardPage
