import type { PowerSource } from './types'

/**
 * Future: read real input draw from an INA219/INA260 breakout wired to the Pi's
 * 5V rail via I²C. Until that hardware exists this stub throws; index.ts falls
 * back to the estimated model when sensor construction fails.
 */
export const ina219PowerSource: PowerSource = {
  source: 'sensor',
  async getWatts(): Promise<number> {
    throw new Error('INA219 sensor not installed yet')
  },
}
