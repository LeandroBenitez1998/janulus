import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { installAutoDbSync, syncWithLocalDb } from './dbSync.js'
import { initEngine } from './engine.js'

const root = createRoot(document.getElementById('root'))

Promise.all([initEngine(), syncWithLocalDb()])
  .then(() => {
    installAutoDbSync()
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
  .catch((err) => {
    root.render(
      <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif', color: '#181411' }}>
        <h1>Could not initialize Janulus engine</h1>
        <p>{err?.message || String(err)}</p>
      </main>,
    )
  })
