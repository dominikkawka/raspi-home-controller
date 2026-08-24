import os from 'node:os'
import type { PowerSource } from './types'

/**
 * Rough Pi 4 Model B power model, in watts:
 *   - ~2.2 W idle (SoC + RAM + USB controller)
 *   - +~4.4 W at full load across 4 cores
 * Does NOT include the display or peripherals. Good enough for trend tracking;
 * swap in an INA219 reading for real numbers before sizing batteries.
 */
const IDLE_WATTS = 2.2
const MAX_LOAD_WATTS = 4.4
const CORES = 4

export const estimatedPowerSource: PowerSource = {
  source: 'estimated',
  async getWatts(): Promise<number> {
    const oneMinLoad = os.loadavg()[0]
    const normalized = Math.min(1, oneMinLoad / CORES)
    return Math.round((IDLE_WATTS + MAX_LOAD_WATTS * normalized) * 100) / 100
  },
}
