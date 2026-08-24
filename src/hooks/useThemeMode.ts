import { useCallback, useEffect, useState } from 'react'
import {
  autoPalette,
  DARK_PALETTE,
  LIGHT_PALETTE,
  paletteFromColors,
  type DashboardPalette,
} from '../lib/palette'
import type { CustomTheme } from './useCustomThemes'

export type ThemeMode = 'auto' | 'light' | 'dark' | `custom:${string}`

const STORAGE_KEY = 'dashboard.theme-mode'
const CUSTOM_PREFIX = 'custom:'

function isThemeMode(raw: string): raw is ThemeMode {
  return (
    raw === 'auto' ||
    raw === 'light' ||
    raw === 'dark' ||
    (raw.startsWith(CUSTOM_PREFIX) && raw.length > CUSTOM_PREFIX.length)
  )
}

function readStoredMode(): ThemeMode {
  const raw = localStorage.getItem(STORAGE_KEY)
  return raw !== null && isThemeMode(raw) ? raw : 'auto'
}

function resolvePalette(mode: ThemeMode, themes: CustomTheme[]): DashboardPalette {
  if (mode === 'light') return LIGHT_PALETTE
  if (mode === 'dark') return DARK_PALETTE
  if (mode.startsWith(CUSTOM_PREFIX)) {
    const theme = themes.find((t) => `custom:${t.id}` === mode)
    if (theme) return paletteFromColors(theme.colors)
  }
  return autoPalette(new Date())
}

interface ThemeModeState {
  mode: ThemeMode
  /** Resolved colors; in auto mode this is a continuous sky gradient */
  palette: DashboardPalette
  cycleMode: () => void
}

/**
 * Theme mode state, persisted to localStorage. Cycles auto → light → dark →
 * every user-created custom theme. If the stored/selected custom theme is
 * deleted, falls back to auto.
 */
export function useThemeMode(customThemes: CustomTheme[]): ThemeModeState {
  const [storedMode, setStoredMode] = useState<ThemeMode>(readStoredMode)

  // If the selected custom theme was deleted, resolve to auto (and let the
  // persistence effect below clean up the stale stored value).
  const selectedExists =
    !storedMode.startsWith(CUSTOM_PREFIX) ||
    customThemes.some((t) => `custom:${t.id}` === storedMode)
  const mode: ThemeMode = selectedExists ? storedMode : 'auto'

  const [palette, setPalette] = useState<DashboardPalette>(() =>
    resolvePalette(mode, customThemes),
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode)
  }, [mode])

  useEffect(() => {
    const update = (): void => setPalette(resolvePalette(mode, customThemes))
    update()
    // Auto palettes shift gradually with the sun — refresh every minute.
    const timer = setInterval(update, 60_000)
    return () => clearInterval(timer)
  }, [mode, customThemes])

  const cycleMode = useCallback((): void => {
    const order: ThemeMode[] = [
      'auto',
      'light',
      'dark',
      ...customThemes.map((t): ThemeMode => `custom:${t.id}`),
    ]
    setStoredMode((m) => order[(order.indexOf(m) + 1) % order.length])
  }, [customThemes])

  return { mode, palette, cycleMode }
}
