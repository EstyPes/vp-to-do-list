import { useState } from 'react'
import InlineEdit from './InlineEdit.jsx'

// One card inside a list: its text (click to edit) and a delete button.
// Drag it to move it. dropMark is a CSS class that draws the "lands here" line.
function CardItem({ card, onEdit, onDelete, dragging, dropMark, onDrag }) {
  const [editing, setEditing] = useState(false)

  function handleSave(title) {
    setEditing(false)
    onEdit(card.id, title)
  }

  function handleDragStart(event) {
    event.dataTransfer.effectAllowed = 'move'
    // Some browsers only start a drag if it carries some data
    event.dataTransfer.setData('application/x-todo-card', String(card.id))
    onDrag(card.id)
  }

  // A card can't be dragged while editing, so you can select its text
  if (editing) {
    return (
      <li className={`card ${dropMark}`}>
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
    <li
      className={`card ${dragging ? 'dragging' : ''} ${dropMark}`}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={() => onDrag(null)}
    >
      {/* Not a real <button>, because some browsers won't drag a card by a button */}
      <div
        role="button"
        tabIndex={0}
        className="card-title"
        title="Click to edit, drag to move"
        onClick={() => setEditing(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setEditing(true)
          }
        }}
      >
        {card.title}
      </div>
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
