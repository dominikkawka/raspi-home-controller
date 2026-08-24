import { getPosition } from 'suncalc'
import { LATITUDE, LONGITUDE } from './sun'

// suncalc v2's getPosition().altitude is already refraction-corrected degrees.
function sunAltitudeDeg(date: Date): number {
  return getPosition(date, LATITUDE, LONGITUDE).altitude
}

export interface DashboardPalette {
  /** Page background */
  bg: string
  /** Card background */
  cardBg: string
  /** Buttons, badges, bar tracks */
  surface: string
  surfaceHover: string
  surfaceActive: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  /** True when the palette is dark enough to need light text */
  isDark: boolean
}

/** The raw color slots a theme is made of (isDark is always derived) */
export type PaletteColors = Omit<DashboardPalette, 'isDark'>

/** Build a usable palette from raw custom-theme colors, deriving isDark. */
export function paletteFromColors(colors: PaletteColors): DashboardPalette {
  return finalize(colors)
}

type PaletteKeyframe = Omit<DashboardPalette, 'isDark'>

const NIGHT: PaletteKeyframe = {
  bg: '#0f172a',
  cardBg: '#1e293b',
  surface: '#334155',
  surfaceHover: '#40506b',
  surfaceActive: '#4d5d78',
  textPrimary: '#f1f5f9',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
}

/** Warm amber tones that peak exactly at sunrise/sunset */
const GOLDEN: PaletteKeyframe = {
  bg: '#7c2d12',
  cardBg: '#9a3412',
  surface: '#b45309',
  surfaceHover: '#c2610c',
  surfaceActive: '#d06f10',
  textPrimary: '#fff7ed',
  textSecondary: '#fed7aa',
  textMuted: '#fdba74',
}

const DAY: PaletteKeyframe = {
  bg: '#f1f5f9',
  cardBg: '#ffffff',
  surface: '#f3f4f6',
  surfaceHover: '#e5e7eb',
  surfaceActive: '#d1d5db',
  textPrimary: '#1e293b',
  textSecondary: '#475569',
  textMuted: '#64748b',
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x))
}

function smoothstep(x: number): number {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return rgbToHex([
    ca[0] + (cb[0] - ca[0]) * t,
    ca[1] + (cb[1] - ca[1]) * t,
    ca[2] + (cb[2] - ca[2]) * t,
  ])
}

function mixKeyframes(
  a: PaletteKeyframe,
  b: PaletteKeyframe,
  t: number,
): PaletteKeyframe {
  return {
    bg: mix(a.bg, b.bg, t),
    cardBg: mix(a.cardBg, b.cardBg, t),
    surface: mix(a.surface, b.surface, t),
    surfaceHover: mix(a.surfaceHover, b.surfaceHover, t),
    surfaceActive: mix(a.surfaceActive, b.surfaceActive, t),
    textPrimary: mix(a.textPrimary, b.textPrimary, t),
    textSecondary: mix(a.textSecondary, b.textSecondary, t),
    textMuted: mix(a.textMuted, b.textMuted, t),
  }
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

function finalize(k: PaletteKeyframe): DashboardPalette {
  return { ...k, isDark: luminance(k.bg) < 0.45 }
}

export const LIGHT_PALETTE: DashboardPalette = finalize(DAY)
export const DARK_PALETTE: DashboardPalette = finalize(NIGHT)

/**
 * Continuous sky palette driven by the sun's altitude:
 *   below -15°  → pure night
 *   -15° … 0°   → night blends into warm amber (peaks at sunrise/sunset)
 *     0° … 15°  → amber fades into daylight
 *   above 15°   → pure day
 */
export function autoPalette(date: Date): DashboardPalette {
  const altitudeDeg = sunAltitudeDeg(date)
  const toGolden = smoothstep((altitudeDeg + 15) / 15)
  const toDay = smoothstep(altitudeDeg / 15)
  return finalize(mixKeyframes(mixKeyframes(NIGHT, GOLDEN, toGolden), DAY, toDay))
}
