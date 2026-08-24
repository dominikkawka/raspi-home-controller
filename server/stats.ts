import { readFile } from 'node:fs/promises'
import { statfsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import os from 'node:os'
import type { SystemStats } from '../shared/api-types'
import { estimatedPowerSource as powerSource } from './power/estimated'

const execFileAsync = promisify(execFile)

async function readCpuTemp(): Promise<number | null> {
  try {
    const raw = await readFile('/sys/class/thermal/thermal_zone0/temp', 'utf8')
    const milli = parseInt(raw.trim(), 10)
    return Number.isFinite(milli) ? milli / 1000 : null
  } catch {
    try {
      const { stdout } = await execFileAsync('vcgencmd', ['measure_temp'], { timeout: 3000 })
      const match = /temp=([\d.]+)/.exec(stdout)
      return match ? parseFloat(match[1]) : null
    } catch {
      return null
    }
  }
}

interface NetSample {
  bytes: number
  at: number
}

let lastNetSample: NetSample | null = null

async function sampleNetBytes(): Promise<number> {
  const raw = await readFile('/proc/net/dev', 'utf8')
  let total = 0
  for (const line of raw.split('\n').slice(2)) {
    const [iface, rest] = line.split(':')
    if (!iface || !rest || iface.trim() === 'lo') continue
    const cols = rest.trim().split(/\s+/)
    total += parseInt(cols[0], 10) + parseInt(cols[8], 10)
  }
  return Number.isFinite(total) ? total : 0
}

async function readNetRates(): Promise<{ rxKbps: number; txKbps: number }> {
  try {
    const bytes = await sampleNetBytes()
    const now = Date.now()
    let kbps = 0
    if (lastNetSample) {
      const dtS = (now - lastNetSample.at) / 1000
      const delta = Math.max(0, bytes - lastNetSample.bytes)
      kbps = dtS > 0 ? delta / dtS / 1024 : 0
    }
    lastNetSample = { bytes, at: now }
    return { rxKbps: Math.round(kbps * 10) / 10, txKbps: Math.round(kbps * 10) / 10 }
  } catch {
    // Not Linux (/proc missing) — report zeros rather than failing the whole payload.
    return { rxKbps: 0, txKbps: 0 }
  }
}

async function readMem(): Promise<{ usedMb: number; totalMb: number }> {
  try {
    const raw = await readFile('/proc/meminfo', 'utf8')
    const get = (key: string): number => {
      const m = new RegExp(`^${key}:\\s+(\\d+) kB`, 'm').exec(raw)
      return m ? parseInt(m[1], 10) : 0
    }
    const totalKb = get('MemTotal')
    const availableKb = get('MemAvailable') || get('MemFree')
    return {
      totalMb: Math.round(totalKb / 1024),
      usedMb: Math.round((totalKb - availableKb) / 1024),
    }
  } catch {
    return { usedMb: 0, totalMb: 0 }
  }
}

function readDisk(): SystemStats['disk'] {
  try {
    const s = statfsSync('/')
    const totalBytes = s.blocks * s.bsize
    const usedBytes = totalBytes - s.bfree * s.bsize
    return {
      totalGb: round1(totalBytes / 1024 ** 3),
      usedGb: round1(usedBytes / 1024 ** 3),
      usedPct: totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : 0,
    }
  } catch {
    return { totalGb: 0, usedGb: 0, usedPct: 0 }
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

export async function collectStats(): Promise<SystemStats> {
  const [tempC, net, mem] = await Promise.all([readCpuTemp(), readNetRates(), readMem()])
  const load = os.loadavg()
  const watts = await powerSource.getWatts()

  return {
    cpu: {
      tempC,
      loadAvg: [round2(load[0]), round2(load[1]), round2(load[2])],
      cores: os.cpus().length,
    },
    mem,
    disk: readDisk(),
    net,
    power: { watts, source: powerSource.source },
    uptimeS: Math.round(os.uptime()),
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
