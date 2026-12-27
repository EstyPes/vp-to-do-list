// Due dates are plain text like "2026-03-09", with no time or time zone.

// Today's date in the user's own time zone, in the same format
function today() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

// 'overdue', 'today' or 'later'. In this format, comparing the text
// also compares the dates.
export function dueStatus(dueDate) {
  if (dueDate < today()) return 'overdue'
  return dueDate === today() ? 'today' : 'later'
}

// "Mar 9", or "Mar 9, 2027" if it's not this year
export function formatDueDate(dueDate) {
  const sameYear = dueDate.slice(0, 4) === today().slice(0, 4)
  return new Date(`${dueDate}T00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  })
}
