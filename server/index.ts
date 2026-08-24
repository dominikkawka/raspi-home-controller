import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type {
  BrightnessRequest,
  DisplayCapabilities,
  PowerRequest,
  SystemStats,
} from '../shared/api-types'
import { collectStats } from './stats'
import {
  probeDisplayCapabilities,
  setBrightness,
  setDisplayPower,
} from './display'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT ?? 8787)
const DIST_DIR = path.resolve(__dirname, '../dist')

const app = express()
app.use(express.json())

let capabilities: DisplayCapabilities = { brightness: 'none', sleep: 'none' }

app.get('/api/stats', async (_req, res) => {
  try {
    const stats: SystemStats = await collectStats()
    res.json(stats)
  } catch (err) {
    console.error('stats collection failed:', err)
    res.status(500).json({ error: 'failed to collect stats' })
  }
})

app.get('/api/display/capabilities', (_req, res) => {
  res.json(capabilities)
})

app.post('/api/display/brightness', async (req, res) => {
  const { percent } = req.body as BrightnessRequest
  if (typeof percent !== 'number' || !Number.isFinite(percent)) {
    res.status(400).json({ error: 'percent must be a number' })
    return
  }
  try {
    await setBrightness(percent)
    res.json({ ok: true })
  } catch (err) {
    console.error('brightness change failed:', err)
    res.status(501).json({ error: 'brightness control unavailable' })
  }
})

app.post('/api/display/power', async (req, res) => {
  const { on } = req.body as PowerRequest
  if (typeof on !== 'boolean') {
    res.status(400).json({ error: 'on must be a boolean' })
    return
  }
  try {
    await setDisplayPower(on)
    res.json({ ok: true })
  } catch (err) {
    console.error('display power change failed:', err)
    res.status(501).json({ error: 'display power control unavailable' })
  }
})

// Serve the built dashboard in production so the Pi kiosk only needs one process.
app.use(express.static(DIST_DIR))
app.get(/^(?!\/api\/).*/, (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'))
})

async function main(): Promise<void> {
  capabilities = await probeDisplayCapabilities()
  console.log(`display capabilities: ${JSON.stringify(capabilities)}`)

  app.listen(PORT, () => {
    console.log(`raspi-home-controller API listening on http://localhost:${PORT}`)
  })
}

main().catch((err) => {
  console.error('fatal startup error:', err)
  process.exit(1)
})
