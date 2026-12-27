import { useEffect, useState } from 'react'
import { api } from './api.js'
import InlineEdit from './InlineEdit.jsx'
import ListColumn from './ListColumn.jsx'

// One board, with its lists side by side. Cards will go in the lists next.
function BoardPage({ boardId }) {
  const [board, setBoard] = useState(null)
  const [lists, setLists] = useState([])
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [newListTitle, setNewListTitle] = useState('')

  // Load the board and its lists at the same time
  useEffect(() => {
    Promise.all([api(`/boards/${boardId}`), api(`/boards/${boardId}/lists`)])
      .then(([boardData, listsData]) => {
        setBoard(boardData.board)
        setLists(listsData.lists)
      })
      .catch((err) => setError(err.message))
  }, [boardId])

  async function handleAddList(event) {
    event.preventDefault()
    const title = newListTitle.trim()
    if (!title) return
    setError('')
    try {
      const { list } = await api(`/boards/${boardId}/lists`, { method: 'POST', body: { title } })
      setLists([...lists, list])
      setNewListTitle('')
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleRenameList(id, title) {
    setError('')
    try {
      const { list } = await api(`/lists/${id}`, { method: 'PATCH', body: { title } })
      setLists(lists.map((l) => (l.id === id ? list : l)))
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteList(list) {
    if (!window.confirm(`Delete the list "${list.title}"? This can't be undone.`)) return
    setError('')
    try {
      await api(`/lists/${list.id}`, { method: 'DELETE' })
      setLists(lists.filter((l) => l.id !== list.id))
    } catch (err) {
      setError(err.message)
    }
  }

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

      <div className="lists-row">
        {lists.map((list) => (
          <ListColumn
            key={list.id}
            list={list}
            onRename={handleRenameList}
            onDelete={handleDeleteList}
          />
        ))}

        <form className="list-column new-list" onSubmit={handleAddList}>
          <input
            aria-label="New list name"
            placeholder="New list name"
            value={newListTitle}
            maxLength={100}
            onChange={(e) => setNewListTitle(e.target.value)}
          />
          <button type="submit" className="primary" disabled={!newListTitle.trim()}>
            Add list
          </button>
        </form>
      </div>
    </main>
  )
}

export default BoardPage
