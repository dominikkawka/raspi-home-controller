import { useCallback, useEffect, useState } from 'react'

export interface BrightnessSetting {
  /** true = brightness follows the day/night schedule (see useNightDimmer) */
  auto: boolean
  /** Manual level 0–100, used whenever auto is false */
  percent: number
}

const STORAGE_KEY = 'dashboard.brightness'

const DEFAULT_SETTING: BrightnessSetting = { auto: true, percent: 100 }

function readStoredSetting(): BrightnessSetting {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return DEFAULT_SETTING
  try {
    const parsed = JSON.parse(raw) as Partial<BrightnessSetting>
    return {
      auto: typeof parsed.auto === 'boolean' ? parsed.auto : true,
      percent:
        typeof parsed.percent === 'number'
          ? Math.max(0, Math.min(100, Math.round(parsed.percent)))
          : 100,
    }
  } catch {
    return DEFAULT_SETTING
  }
}

export interface ManualBrightnessState extends BrightnessSetting {
  setAuto: (auto: boolean) => void
  setPercent: (percent: number) => void
}

/** Display brightness preference, persisted to localStorage. */
export function useManualBrightness(): ManualBrightnessState {
  const [setting, setSetting] = useState<BrightnessSetting>(readStoredSetting)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setting))
  }, [setting])

  const setAuto = useCallback((auto: boolean): void => {
    setSetting((s) => ({ ...s, auto }))
  }, [])

  const setPercent = useCallback((percent: number): void => {
    setSetting((s) => ({ ...s, percent: Math.max(0, Math.min(100, Math.round(percent))) }))
  }, [])

  return { ...setting, setAuto, setPercent }
}
