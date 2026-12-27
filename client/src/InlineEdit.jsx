import { useState } from 'react'

// Shows text. When editing, shows an input instead:
// Enter or clicking away saves, Escape cancels.
// Can be reused for board, list and card names.
function InlineEdit({ value, onSave, onCancel, className = '', ariaLabel, maxLength = 100 }) {
  const [draft, setDraft] = useState(value)

  function save() {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== value) onSave(trimmed)
    else onCancel()
  }

  return (
    <input
      className={`inline-edit ${className}`}
      aria-label={ariaLabel}
      value={draft}
      maxLength={maxLength}
      autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.target.blur()
        if (e.key === 'Escape') {
          e.preventDefault() // so it doesn't also close the card window
          onCancel()
        }
      }}
    />
  )
}

export default InlineEdit
