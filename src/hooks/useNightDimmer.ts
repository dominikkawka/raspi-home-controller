import { useCallback, useEffect, useRef, useState } from 'react'
import type { DisplayCapabilities } from '../../shared/api-types'
import { getDisplayCapabilities, setBrightness, setDisplayPower } from '../lib/api'
import { isNighttime } from '../lib/sun'

// --- Tunables ---------------------------------------------------------------
const EVENING_BRIGHTNESS_PCT = 35 // hardware dim level after sunset
const DAY_BRIGHTNESS_PCT = 100
const OVERLAY_OPACITY = 0.55 // CSS fallback when the panel has no hw control
const NIGHT_START_HOUR = 23.5 // 23:30 — screen sleeps
const NIGHT_END_HOUR = 7 // 07:00 — screen wakes
const TICK_MS = 30_000
// -----------------------------------------------------------------------------

function hourOfDay(d: Date): number {
  return d.getHours() + d.getMinutes() / 60
}

function isOvernight(d: Date): boolean {
  const h = hourOfDay(d)
  return h >= NIGHT_START_HOUR || h < NIGHT_END_HOUR
}

export interface NightDimmerOptions {
  /** Manual brightness percent to hold; null/undefined = follow the day/night schedule */
  manualBrightness?: number | null
}

interface NightDimmerState {
  overlayOpacity: number
  sleeping: boolean
}

/**
 * Keeps display brightness in sync with the time of day and puts the panel to
 * sleep overnight. Degrades gracefully:
 *   - hardware brightness (sysfs/ddcutil) if available, else a CSS overlay
 *   - no-op entirely when the companion API is unreachable (e.g. dev machine)
 * Wakes on any pointer event so a sleeping kiosk comes back on touch.
 * With `manualBrightness` set, the scheduled day/night levels are skipped and
 * that fixed level is held instead (overnight sleep still applies).
 */
export function useNightDimmer(enabled: boolean, options?: NightDimmerOptions): NightDimmerState {
  const manualBrightness = options?.manualBrightness ?? null
  const [caps, setCaps] = useState<DisplayCapabilities | null>(null)
  const [overlayOpacity, setOverlayOpacity] = useState(0)
  const [sleeping, setSleeping] = useState(false)

  const capsRef = useRef<DisplayCapabilities | null>(null)
  const sleepingRef = useRef(false)
  const lastBrightnessRef = useRef<number | null>(null)

  // Keep the manual level in a ref so applySchedule stays referentially stable —
  // otherwise every slider drag would tear down and restart the scheduler tick.
  const manualBrightnessRef = useRef<number | null>(manualBrightness)

  useEffect(() => {
    capsRef.current = caps
  }, [caps])

  useEffect(() => {
    manualBrightnessRef.current = manualBrightness
  }, [manualBrightness])

  useEffect(() => {
    if (!enabled) return
    getDisplayCapabilities()
      .then(setCaps)
      .catch(() => {})
  }, [enabled])

  const pushBrightness = useCallback(async (pct: number): Promise<void> => {
    if (lastBrightnessRef.current === pct) return
    lastBrightnessRef.current = pct
    try {
      await setBrightness(pct)
    } catch {
      lastBrightnessRef.current = null // allow retry on next tick
    }
  }, [])

  const pushPower = useCallback(async (on: boolean): Promise<void> => {
    try {
      await setDisplayPower(on)
    } catch {
      // unsupported or transient failure — nothing else to do
    }
  }, [])

  const applySchedule = useCallback(
    async (now: Date): Promise<void> => {
      const hwDimmable =
        capsRef.current !== null && capsRef.current.brightness !== 'none'

      if (isOvernight(now)) {
        if (!sleepingRef.current) {
          sleepingRef.current = true
          setSleeping(true)
          setOverlayOpacity(0)
          lastBrightnessRef.current = null
          await pushPower(false)
        }
        return
      }

      if (sleepingRef.current) {
        sleepingRef.current = false
        setSleeping(false)
        await pushPower(true)
      }

      if (manualBrightnessRef.current !== null) {
        // User override: hold their level, never the schedule
        setOverlayOpacity(0)
        await pushBrightness(manualBrightnessRef.current)
      } else if (hwDimmable) {
        setOverlayOpacity(0)
        await pushBrightness(isNighttime(now) ? EVENING_BRIGHTNESS_PCT : DAY_BRIGHTNESS_PCT)
      } else {
        setOverlayOpacity(isNighttime(now) ? OVERLAY_OPACITY : 0)
      }
    },
    [pushBrightness, pushPower],
  )

  useEffect(() => {
    if (!enabled) return
    const tick = (): void => {
      void applySchedule(new Date()).catch(() => {})
    }
    tick()
    const timer = setInterval(tick, TICK_MS)
    return () => clearInterval(timer)
  }, [enabled, applySchedule])

  useEffect(() => {
    if (!enabled) return
    const wake = (): void => {
      if (!sleepingRef.current) return
      sleepingRef.current = false
      setSleeping(false)
      void applySchedule(new Date()).catch(() => {})
    }
    window.addEventListener('pointerdown', wake)
    return () => window.removeEventListener('pointerdown', wake)
  }, [enabled, applySchedule])

  return { overlayOpacity, sleeping }
}
