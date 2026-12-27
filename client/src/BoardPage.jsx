import { useEffect, useState } from 'react'
import { api } from './api.js'
import CardDialog from './CardDialog.jsx'
import InlineEdit from './InlineEdit.jsx'
import ListColumn from './ListColumn.jsx'

// One board, with its lists side by side and the cards inside each list.
function BoardPage({ boardId }) {
  const [board, setBoard] = useState(null)
  const [lists, setLists] = useState([])
  const [cards, setCards] = useState([])
  const [labels, setLabels] = useState([])
  const [openCardId, setOpenCardId] = useState(null) // the card whose details are open, if any
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [newListTitle, setNewListTitle] = useState('')
  const [draggingId, setDraggingId] = useState(null) // the card being dragged, if any

  // Load the board, its lists, its labels and all its cards at the same time
  useEffect(() => {
    Promise.all([
      api(`/boards/${boardId}`),
      api(`/boards/${boardId}/lists`),
      api(`/boards/${boardId}/cards`),
      api(`/boards/${boardId}/labels`),
    ])
      .then(([boardData, listsData, cardsData, labelsData]) => {
        setBoard(boardData.board)
        setLists(listsData.lists)
        setCards(cardsData.cards)
        setLabels(labelsData.labels)
      })
      .catch((err) => setError(err.message))
  }, [boardId])

  // Returns true if the card was added, so the list can clear its input
  async function handleAddCard(listId, title) {
    setError('')
    try {
      const { card } = await api(`/lists/${listId}/cards`, { method: 'POST', body: { title } })
      setCards((current) => [...current, card])
      return true
    } catch (err) {
      setError(err.message)
      return false
    }
  }

  // The card window saves changes itself, then hands us the updated card
  function handleCardChange(card) {
    setCards((current) => current.map((c) => (c.id === card.id ? card : c)))
  }

  function handleLabelDeleted(labelId) {
    setLabels((current) => current.filter((l) => l.id !== labelId))
    // The server takes it off every card too, so do the same here
    setCards((current) =>
      current.map((c) => ({ ...c, label_ids: c.label_ids.filter((id) => id !== labelId) })),
    )
  }

  async function handleDeleteCard(card) {
    if (!window.confirm(`Delete the card "${card.title}"?`)) return
    setError('')
    try {
      await api(`/cards/${card.id}`, { method: 'DELETE' })
      setCards((current) => current.filter((c) => c.id !== card.id))
    } catch (err) {
      setError(err.message)
    }
  }

  // Called when the dragged card is dropped. index = how many other cards
  // will be above it in that list.
  async function handleDropCard(listId, index) {
    const card = cards.find((c) => c.id === draggingId)
    setDraggingId(null)
    if (!card) return

    // Dropped back where it started: nothing to save
    const oldIndex = cards.filter((c) => c.list_id === card.list_id).indexOf(card)
    if (listId === card.list_id && index === oldIndex) return

    // Move it on screen straight away, then save. If saving fails, put it back.
    const others = cards.filter((c) => c.id !== card.id)
    const target = others.filter((c) => c.list_id === listId)
    target.splice(index, 0, { ...card, list_id: listId })
    setError('')
    setCards([...others.filter((c) => c.list_id !== listId), ...target])
    try {
      await api(`/cards/${card.id}/move`, { method: 'PATCH', body: { list_id: listId, index } })
    } catch (err) {
      setCards(cards)
      setError(err.message)
    }
  }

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
      // The server deletes the list's cards too, so drop them here
      setCards((current) => current.filter((c) => c.list_id !== list.id))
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

  const openCard = cards.find((c) => c.id === openCardId)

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
            cards={cards.filter((card) => card.list_id === list.id)}
            onRename={handleRenameList}
            onDelete={handleDeleteList}
            onAddCard={handleAddCard}
            labels={labels}
            onOpenCard={setOpenCardId}
            onDeleteCard={handleDeleteCard}
            draggingId={draggingId}
            onDragCard={setDraggingId}
            onDropCard={handleDropCard}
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

      {openCard && (
        <CardDialog
          key={openCard.id}
          card={openCard}
          labels={labels}
          boardId={boardId}
          onCardChange={handleCardChange}
          onLabelAdded={(label) => setLabels((current) => [...current, label])}
          onLabelDeleted={handleLabelDeleted}
          onClose={() => setOpenCardId(null)}
        />
      )}
    </main>
  )
}

export default BoardPage
