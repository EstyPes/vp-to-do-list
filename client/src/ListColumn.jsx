import { useState } from 'react'
import CardItem from './CardItem.jsx'
import InlineEdit from './InlineEdit.jsx'

// One list on a board: its name (click to rename), a delete button,
// its cards, and a box at the bottom to add a new card.
function ListColumn({ list, cards, onRename, onDelete, onAddCard, onEditCard, onDeleteCard }) {
  const [renaming, setRenaming] = useState(false)
  const [newCardTitle, setNewCardTitle] = useState('')

  function handleSave(title) {
    setRenaming(false)
    onRename(list.id, title)
  }

  async function handleAddCard(event) {
    event.preventDefault()
    const title = newCardTitle.trim()
    if (!title) return
    // Only clear the box if the card was saved, so nothing typed is lost
    if (await onAddCard(list.id, title)) setNewCardTitle('')
  }

  return (
    <section className="list-column" aria-label={list.title}>
      <div className="list-header">
        {renaming ? (
          <InlineEdit
            value={list.title}
            ariaLabel="List name"
            onSave={handleSave}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <h3>
            <button
              type="button"
              className="list-title"
              title="Click to rename"
              onClick={() => setRenaming(true)}
            >
              {list.title}
            </button>
          </h3>
        )}
        <button
          type="button"
          className="danger list-delete"
          aria-label={`Delete list ${list.title}`}
          title="Delete list"
          onClick={() => onDelete(list)}
        >
          ✕
        </button>
      </div>

      {cards.length > 0 && (
        <ul className="card-list">
          {cards.map((card) => (
            <CardItem key={card.id} card={card} onEdit={onEditCard} onDelete={onDeleteCard} />
          ))}
        </ul>
      )}

      <form className="new-card" onSubmit={handleAddCard}>
        <input
          aria-label={`New card in ${list.title}`}
          placeholder="Add a card"
          value={newCardTitle}
          maxLength={200}
          onChange={(e) => setNewCardTitle(e.target.value)}
        />
        <button type="submit" disabled={!newCardTitle.trim()}>
          Add
        </button>
      </form>
    </section>
  )
}

export default ListColumn
