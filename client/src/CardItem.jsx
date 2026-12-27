import { dueStatus, formatDueDate } from './dates.js'

// One card inside a list: its labels, its text, small signs for its other
// details, and a delete button. Click it to open the details; drag it to move it.
// dropMark is a CSS class that draws the "lands here" line.
function CardItem({ card, labels, onOpen, onDelete, dragging, dropMark, onDrag }) {
  const cardLabels = labels.filter((label) => card.label_ids.includes(label.id))
  const doneCount = card.checklist.filter((item) => item.done).length
  const hasBadges = card.due_date || card.description || card.checklist.length > 0

  function handleDragStart(event) {
    event.dataTransfer.effectAllowed = 'move'
    // Some browsers only start a drag if it carries some data
    event.dataTransfer.setData('application/x-todo-card', String(card.id))
    onDrag(card.id)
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
        title="Click to open, drag to move"
        onClick={() => onOpen(card.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpen(card.id)
          }
        }}
      >
        {cardLabels.length > 0 && (
          <div className="card-labels">
            {cardLabels.map((label) => (
              <span key={label.id} className={`label label-${label.color}`}>{label.name}</span>
            ))}
          </div>
        )}
        {card.title}
        {hasBadges && (
          <div className="card-badges">
            {card.due_date && (
              <span className={`badge due-${dueStatus(card.due_date)}`}>
                {dueStatus(card.due_date) === 'overdue' ? 'Overdue' : 'Due'} {formatDueDate(card.due_date)}
              </span>
            )}
            {card.checklist.length > 0 && (
              <span className="badge">☑ {doneCount}/{card.checklist.length}</span>
            )}
            {card.description && <span className="badge">Notes</span>}
          </div>
        )}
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
