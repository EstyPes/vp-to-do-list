import { useRef, useState } from 'react'
import CardItem from './CardItem.jsx'
import InlineEdit from './InlineEdit.jsx'

// One list on a board: its name (click to rename), a delete button,
// its cards, and a box at the bottom to add a new card.
// Cards can be dropped anywhere on the column.
function ListColumn({
  list,
  cards,
  labels,
  onRename,
  onDelete,
  onAddCard,
  onOpenCard,
  onDeleteCard,
  draggingId,
  onDragCard,
  onDropCard,
}) {
  const [renaming, setRenaming] = useState(false)
  const [newCardTitle, setNewCardTitle] = useState('')
  const [dropIndex, setDropIndex] = useState(null) // where a dragged card would land
  const cardListRef = useRef(null)

  const dragging = draggingId !== null
  const isTarget = dragging && dropIndex !== null
  // The dragged card doesn't count when working out its new place
  const otherCards = cards.filter((card) => card.id !== draggingId)

  // Counts the cards whose middle is above the mouse
  function findDropIndex(event) {
    const items = [...(cardListRef.current?.children ?? [])]
    return items.filter((item, i) => {
      if (cards[i].id === draggingId) return false
      const box = item.getBoundingClientRect()
      return event.clientY > box.top + box.height / 2
    }).length
  }

  function handleDragOver(event) {
    if (!dragging) return // ignore files and other things dragged in
    event.preventDefault() // tells the browser that dropping here is allowed
    event.dataTransfer.dropEffect = 'move'
    setDropIndex(findDropIndex(event))
  }

  function handleDragLeave(event) {
    // This also fires when moving between things inside the column; ignore those
    if (!event.currentTarget.contains(event.relatedTarget)) setDropIndex(null)
  }

  function handleDrop(event) {
    if (!dragging) return
    event.preventDefault()
    setDropIndex(null)
    onDropCard(list.id, findDropIndex(event))
  }

  // Which card shows the "it will land here" line, and on which side
  function dropMark(card) {
    if (!isTarget) return ''
    if (card === otherCards[dropIndex]) return 'drop-before'
    if (dropIndex === otherCards.length && card === otherCards.at(-1)) return 'drop-after'
    return ''
  }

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
    <section
      className={`list-column ${isTarget ? 'drop-target' : ''}`}
      aria-label={list.title}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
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
        <ul className="card-list" ref={cardListRef}>
          {cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              labels={labels}
              onOpen={onOpenCard}
              onDelete={onDeleteCard}
              dragging={card.id === draggingId}
              dropMark={dropMark(card)}
              onDrag={onDragCard}
            />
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
