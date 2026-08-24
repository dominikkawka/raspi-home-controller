import { readdir, readFile, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { DisplayCapabilities } from '../shared/api-types'

const execFileAsync = promisify(execFile)

const BACKLIGHT_DIR = '/sys/class/backlight'
const DDC_BRIGHTNESS_VCP = 0x10

export const displayCapabilities: DisplayCapabilities = {
  brightness: 'none',
  sleep: 'none',
}

/** Probed once at boot so the frontend can adapt its dimming strategy. */
export async function probeDisplayCapabilities(): Promise<DisplayCapabilities> {
  // 1. sysfs backlight (official RPi touchscreen and similar panels)
  try {
    const entries = await readdir(BACKLIGHT_DIR)
    if (entries.length > 0) {
      displayCapabilities.brightness = 'sysfs'
    }
  } catch {
    // no backlight dir — keep probing
  }

  // 2. DDC/CI over HDMI (some third-party monitors)
  if (displayCapabilities.brightness === 'none') {
    try {
      await execFileAsync('ddcutil', ['getvcp', String(DDC_BRIGHTNESS_VCP)], { timeout: 5000 })
      displayCapabilities.brightness = 'ddcutil'
    } catch {
      displayCapabilities.brightness = 'none'
    }
  }

  // 3. HDMI output power via vcgencmd (works on any HDMI display)
  try {
    await execFileAsync('vcgencmd', ['display_power'], { timeout: 3000 })
    displayCapabilities.sleep = 'vcgencmd'
  } catch {
    displayCapabilities.sleep = 'none'
  }

  return displayCapabilities
}

async function sysfsBacklightDir(): Promise<string | null> {
  try {
    const entries = await readdir(BACKLIGHT_DIR)
    return entries.length > 0 ? `${BACKLIGHT_DIR}/${entries[0]}` : null
  } catch {
    return null
  }
}

function clampPercent(percent: number): number {
  return Math.max(0, Math.min(100, Math.round(percent)))
}

export async function setBrightness(percent: number): Promise<void> {
  const pct = clampPercent(percent)

  if (displayCapabilities.brightness === 'sysfs') {
    const dir = await sysfsBacklightDir()
    if (!dir) throw new Error('backlight device disappeared')
    const max = parseInt((await readFile(`${dir}/max_brightness`, 'utf8')).trim(), 10)
    await writeFile(`${dir}/brightness`, String(Math.round((pct / 100) * max)))
    return
  }

  if (displayCapabilities.brightness === 'ddcutil') {
    await execFileAsync('ddcutil', ['setvcp', String(DDC_BRIGHTNESS_VCP), String(pct)], {
      timeout: 8000,
    })
    return
  }

  throw new Error('no hardware brightness backend available')
}

export async function setDisplayPower(on: boolean): Promise<void> {
  if (displayCapabilities.sleep !== 'vcgencmd') {
    throw new Error('no display power backend available')
  }
  await execFileAsync('vcgencmd', ['display_power', on ? '1' : '0'], { timeout: 3000 })
}
