import { useEffect, useState } from 'react'
import { api } from './api.js'
import InlineEdit from './InlineEdit.jsx'

// The home page: a grid of the user's boards
function BoardsPage() {
  const [boards, setBoards] = useState(null)
  const [error, setError] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [renamingId, setRenamingId] = useState(null)

  useEffect(() => {
    api('/boards')
      .then((data) => setBoards(data.boards))
      .catch((err) => setError(err.message))
  }, [])

  async function handleCreate(event) {
    event.preventDefault()
    const title = newTitle.trim()
    if (!title) return
    setError('')
    try {
      const { board } = await api('/boards', { method: 'POST', body: { title } })
      setBoards([board, ...boards])
      setNewTitle('')
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRename(id, title) {
    setRenamingId(null)
    setError('')
    try {
      const { board } = await api(`/boards/${id}`, { method: 'PATCH', body: { title } })
      setBoards(boards.map((b) => (b.id === id ? board : b)))
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDelete(board) {
    if (!window.confirm(`Delete the board "${board.title}"? This can't be undone.`)) return
    setError('')
    try {
      await api(`/boards/${board.id}`, { method: 'DELETE' })
      setBoards(boards.filter((b) => b.id !== board.id))
    } catch (err) {
      setError(err.message)
    }
  }

  if (boards === null) {
    return <main className="app">{error ? <p className="error">{error}</p> : 'Loading…'}</main>
  }

  return (
    <main className="app">
      <h2 className="boards-heading">Boards</h2>
      {error && <p className="error" role="alert">{error}</p>}

      {/* The "new board" box, centred above the list of boards */}
      <form className="new-board" onSubmit={handleCreate}>
        <input
          aria-label="New board name"
          placeholder="New board name"
          value={newTitle}
          maxLength={100}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <button type="submit" className="primary" disabled={!newTitle.trim()}>
          Create board
        </button>
      </form>

      <ul className="board-grid">
        {boards.map((board) => (
          <li key={board.id} className="board-tile">
            {renamingId === board.id ? (
              <InlineEdit
                value={board.title}
                ariaLabel="Board name"
                onSave={(title) => handleRename(board.id, title)}
                onCancel={() => setRenamingId(null)}
              />
            ) : (
              <a className="board-link" href={`#/boards/${board.id}`}>
                {board.title}
              </a>
            )}
            <div className="tile-actions">
              <button type="button" onClick={() => setRenamingId(board.id)}>Rename</button>
              <button type="button" className="danger" onClick={() => handleDelete(board)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      {boards.length === 0 && <p className="muted empty-boards">You don't have any boards yet. Create one to get started.</p>}
    </main>
  )
}

export default BoardsPage
