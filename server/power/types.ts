import type { PowerStats } from '../../shared/api-types'

export interface PowerSource extends Pick<PowerStats, 'source'> {
  getWatts(): Promise<number>
}
