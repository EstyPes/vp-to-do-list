import { useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import InlineEdit from './InlineEdit.jsx'

// Must match COLORS in server/src/labels.js
const LABEL_COLORS = ['green', 'yellow', 'orange', 'red', 'purple', 'blue']

// The window that opens when you click a card: its text, labels, due date,
// description and checklist. Every change is saved as you make it; the
// description and due date save when you click away or close the window.
function CardDialog({ card, labels, boardId, onCardChange, onLabelAdded, onLabelDeleted, onClose }) {
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [editingItemId, setEditingItemId] = useState(null)
  const [newItemText, setNewItemText] = useState('')
  const [newLabelName, setNewLabelName] = useState('')
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0])
  const dialogRef = useRef(null)
  const descriptionRef = useRef(null)
  const dueDateRef = useRef(null)

  // showModal() is what makes the browser dim the page behind,
  // keep the keyboard inside the window, and close it with Escape
  useEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal()
  }, [])

  // Sends a change to the server, which answers with the updated card.
  // Returns true if it worked.
  async function saveChange(path, options) {
    setError('')
    try {
      const data = await api(path, options)
      onCardChange(data.card)
      return true
    } catch (err) {
      setError(err.message)
      return false
    }
  }

  // Saves the description and due date, if they're different from what's saved
  async function saveDetails() {
    const changes = {}
    const description = descriptionRef.current.value.trim()
    if (description !== card.description) changes.description = description

    const dateInput = dueDateRef.current
    if (dateInput.validity.badInput) {
      dateInput.value = card.due_date ?? '' // half-typed date: put the old one back
    } else if (dateInput.value !== (card.due_date ?? '')) {
      changes.due_date = dateInput.value || null
    }

    if (Object.keys(changes).length === 0) return true
    return saveChange(`/cards/${card.id}`, { method: 'PATCH', body: changes })
  }

  // Stays open if saving fails, so nothing typed is lost
  async function handleClose() {
    if (await saveDetails()) dialogRef.current?.close()
  }

  function handleRename(title) {
    setRenaming(false)
    saveChange(`/cards/${card.id}`, { method: 'PATCH', body: { title } })
  }

  function handleRemoveDueDate() {
    dueDateRef.current.value = ''
    saveDetails()
  }

  function handleToggleLabel(label) {
    const method = card.label_ids.includes(label.id) ? 'DELETE' : 'PUT'
    saveChange(`/cards/${card.id}/labels/${label.id}`, { method })
  }

  // Makes a new label for the board and puts it on this card
  async function handleAddLabel(event) {
    event.preventDefault()
    const name = newLabelName.trim()
    if (!name) return
    setError('')
    try {
      const { label } = await api(`/boards/${boardId}/labels`, {
        method: 'POST',
        body: { name, color: newLabelColor },
      })
      onLabelAdded(label)
      setNewLabelName('')
      await saveChange(`/cards/${card.id}/labels/${label.id}`, { method: 'PUT' })
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleDeleteLabel(label) {
    if (!window.confirm(`Delete the label "${label.name}"? It will be removed from every card on this board.`)) return
    setError('')
    try {
      await api(`/labels/${label.id}`, { method: 'DELETE' })
      onLabelDeleted(label.id)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleAddItem(event) {
    event.preventDefault()
    const text = newItemText.trim()
    if (!text) return
    if (await saveChange(`/cards/${card.id}/checklist`, { method: 'POST', body: { text } })) {
      setNewItemText('')
    }
  }

  function handleRenameItem(id, text) {
    setEditingItemId(null)
    saveChange(`/checklist/${id}`, { method: 'PATCH', body: { text } })
  }

  const doneCount = card.checklist.filter((item) => item.done).length

  return (
    <dialog
      ref={dialogRef}
      className="card-dialog"
      aria-label={`Card: ${card.title}`}
      onClose={onClose}
      onCancel={(e) => {
        // Escape was pressed: save first, then close
        e.preventDefault()
        handleClose()
      }}
      onMouseDown={(e) => {
        // The dimmed area around the window counts as the <dialog> itself
        if (e.target === e.currentTarget) handleClose()
      }}
    >
      <div className="card-dialog-body">
        <div className="card-dialog-header">
          {renaming ? (
            <InlineEdit
              value={card.title}
              ariaLabel="Card text"
              maxLength={200}
              onSave={handleRename}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <h2>
              <button type="button" className="text-button" title="Click to edit" onClick={() => setRenaming(true)}>
                {card.title}
              </button>
            </h2>
          )}
          <button type="button" className="icon-button" aria-label="Close" title="Close" onClick={handleClose}>
            ✕
          </button>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <section>
          <h3>Labels</h3>
          {labels.length > 0 && (
            <ul className="label-picker">
              {labels.map((label) => {
                const isOn = card.label_ids.includes(label.id)
                return (
                  <li key={label.id}>
                    <button
                      type="button"
                      className={`label label-${label.color} ${isOn ? 'on' : ''}`}
                      aria-pressed={isOn}
                      onClick={() => handleToggleLabel(label)}
                    >
                      {isOn && '✓ '}
                      {label.name}
                    </button>
                    <button
                      type="button"
                      className="danger icon-button"
                      aria-label={`Delete label ${label.name}`}
                      title="Delete label from the board"
                      onClick={() => handleDeleteLabel(label)}
                    >
                      ✕
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <form className="new-label" onSubmit={handleAddLabel}>
            <input
              aria-label="New label name"
              placeholder="New label"
              value={newLabelName}
              maxLength={30}
              onChange={(e) => setNewLabelName(e.target.value)}
            />
            <div className="color-picker" role="radiogroup" aria-label="Label colour">
              {LABEL_COLORS.map((color) => (
                <input
                  key={color}
                  type="radio"
                  name="label-color"
                  className={`label-${color}`}
                  aria-label={color}
                  title={color}
                  checked={newLabelColor === color}
                  onChange={() => setNewLabelColor(color)}
                />
              ))}
            </div>
            <button type="submit" disabled={!newLabelName.trim()}>Add</button>
          </form>
        </section>

        <section>
          <h3><label htmlFor="card-due-date">Due date</label></h3>
          <div className="due-date-row">
            <input
              id="card-due-date"
              ref={dueDateRef}
              type="date"
              max="9999-12-31"
              defaultValue={card.due_date ?? ''}
              onBlur={saveDetails}
            />
            {card.due_date && (
              <button type="button" onClick={handleRemoveDueDate}>Remove</button>
            )}
          </div>
        </section>

        <section>
          <h3><label htmlFor="card-description">Description</label></h3>
          <textarea
            id="card-description"
            ref={descriptionRef}
            rows={4}
            maxLength={5000}
            placeholder="Add more details"
            defaultValue={card.description}
            onBlur={saveDetails}
          />
        </section>

        <section>
          <h3>Checklist</h3>
          {card.checklist.length > 0 && (
            <>
              <div className="checklist-progress">
                <progress value={doneCount} max={card.checklist.length} aria-label="Checklist progress" />
                {doneCount}/{card.checklist.length}
              </div>
              <ul className="checklist">
                {card.checklist.map((item) => (
                  <li key={item.id}>
                    <input
                      type="checkbox"
                      aria-label={item.text}
                      checked={item.done}
                      onChange={() =>
                        saveChange(`/checklist/${item.id}`, { method: 'PATCH', body: { done: !item.done } })
                      }
                    />
                    {editingItemId === item.id ? (
                      <InlineEdit
                        value={item.text}
                        ariaLabel="Checklist item"
                        maxLength={200}
                        onSave={(text) => handleRenameItem(item.id, text)}
                        onCancel={() => setEditingItemId(null)}
                      />
                    ) : (
                      <button
                        type="button"
                        className={`text-button ${item.done ? 'done' : ''}`}
                        title="Click to edit"
                        onClick={() => setEditingItemId(item.id)}
                      >
                        {item.text}
                      </button>
                    )}
                    <button
                      type="button"
                      className="danger icon-button"
                      aria-label={`Delete item ${item.text}`}
                      title="Delete item"
                      onClick={() => saveChange(`/checklist/${item.id}`, { method: 'DELETE' })}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <form className="new-item" onSubmit={handleAddItem}>
            <input
              aria-label="New checklist item"
              placeholder="Add an item"
              value={newItemText}
              maxLength={200}
              onChange={(e) => setNewItemText(e.target.value)}
            />
            <button type="submit" disabled={!newItemText.trim()}>Add</button>
          </form>
        </section>
      </div>
    </dialog>
  )
}

export default CardDialog
