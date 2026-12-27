import { useState } from 'react'
import InlineEdit from './InlineEdit.jsx'

// One list on a board: its name (click to rename) and a delete button.
// Cards will go inside it in the next step.
function ListColumn({ list, onRename, onDelete }) {
  const [renaming, setRenaming] = useState(false)

  function handleSave(title) {
    setRenaming(false)
    onRename(list.id, title)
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
    </section>
  )
}

export default ListColumn
