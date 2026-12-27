import { useState } from 'react'
import InlineEdit from './InlineEdit.jsx'

// One card inside a list: its text (click to edit) and a delete button.
function CardItem({ card, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false)

  function handleSave(title) {
    setEditing(false)
    onEdit(card.id, title)
  }

  if (editing) {
    return (
      <li className="card">
        <InlineEdit
          value={card.title}
          ariaLabel="Card text"
          maxLength={200}
          onSave={handleSave}
          onCancel={() => setEditing(false)}
        />
      </li>
    )
  }

  return (
    <li className="card">
      <button
        type="button"
        className="card-title"
        title="Click to edit"
        onClick={() => setEditing(true)}
      >
        {card.title}
      </button>
      <button
        type="button"
        className="danger card-delete"
        aria-label={`Delete card ${card.title}`}
        title="Delete card"
        onClick={() => onDelete(card)}
      >
        ✕
      </button>
    </li>
  )
}

export default CardItem
