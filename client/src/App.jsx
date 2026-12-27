import { useEffect, useState } from 'react'

function App() {
  const [status, setStatus] = useState('checking...')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setStatus(data.ok ? 'connected' : 'error'))
      .catch(() => setStatus('not reachable'))
  }, [])

  return (
    <main className="app">
      <h1>VP To-Do</h1>
      <p>Server: {status}</p>
    </main>
  )
}

export default App
