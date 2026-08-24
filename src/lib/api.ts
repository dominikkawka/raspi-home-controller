import type {
  BrightnessRequest,
  DisplayCapabilities,
  PowerRequest,
  SystemStats,
} from '../../shared/api-types'

const BASE = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'content-type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export function getStats(): Promise<SystemStats> {
  return request<SystemStats>('/stats')
}

export function getDisplayCapabilities(): Promise<DisplayCapabilities> {
  return request<DisplayCapabilities>('/display/capabilities')
}

export function setBrightness(percent: number): Promise<void> {
  return request<void>('/display/brightness', {
    method: 'POST',
    body: JSON.stringify({ percent } satisfies BrightnessRequest),
  })
}

export function setDisplayPower(on: boolean): Promise<void> {
  return request<void>('/display/power', {
    method: 'POST',
    body: JSON.stringify({ on } satisfies PowerRequest),
  })
}
