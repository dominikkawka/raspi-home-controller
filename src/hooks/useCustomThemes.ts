import { useCallback, useEffect, useState } from 'react'
import type { PaletteColors } from '../lib/palette'

export interface CustomTheme {
  id: string
  name: string
  /** Raw color slots; future fields (gradients, per-card overrides) can be
   *  added alongside and survive storage round-trips thanks to the tolerant
   *  parser below. */
  colors: PaletteColors
}

const STORAGE_KEY = 'dashboard.custom-themes'

const COLOR_KEYS = [
  'bg',
  'cardBg',
  'surface',
  'surfaceHover',
  'surfaceActive',
  'textPrimary',
  'textSecondary',
  'textMuted',
] as const satisfies readonly (keyof PaletteColors)[]

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** Validate one stored entry; malformed entries are skipped, unknown extra
 *  properties are preserved. */
function parseTheme(entry: unknown): CustomTheme | null {
  if (typeof entry !== 'object' || entry === null) return null
  const e = entry as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.name !== 'string') return null
  const colors = e.colors
  if (typeof colors !== 'object' || colors === null) return null
  const c = colors as Record<string, unknown>
  for (const key of COLOR_KEYS) {
    if (typeof c[key] !== 'string') return null
  }
  return entry as CustomTheme
}

function readStoredThemes(): CustomTheme[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.map(parseTheme).filter((t): t is CustomTheme => t !== null)
  } catch {
    return []
  }
}

export interface CustomThemesState {
  themes: CustomTheme[]
  addTheme: (name: string, colors: PaletteColors) => CustomTheme
  updateTheme: (id: string, patch: Partial<Pick<CustomTheme, 'name' | 'colors'>>) => void
  removeTheme: (id: string) => void
}

/** User-created themes, persisted to localStorage. */
export function useCustomThemes(): CustomThemesState {
  const [themes, setThemes] = useState<CustomTheme[]>(readStoredThemes)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(themes))
  }, [themes])

  const addTheme = useCallback((name: string, colors: PaletteColors): CustomTheme => {
    const theme: CustomTheme = { id: newId(), name, colors }
    setThemes((ts) => [...ts, theme])
    return theme
  }, [])

  const updateTheme = useCallback(
    (id: string, patch: Partial<Pick<CustomTheme, 'name' | 'colors'>>): void => {
      setThemes((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)))
    },
    [],
  )

  const removeTheme = useCallback((id: string): void => {
    setThemes((ts) => ts.filter((t) => t.id !== id))
  }, [])

  return { themes, addTheme, updateTheme, removeTheme }
}
