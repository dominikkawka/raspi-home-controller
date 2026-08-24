import { getTimes } from 'suncalc'

// Waterford, Ireland
export const LATITUDE = 52.0942
export const LONGITUDE = -7.05

/** True between sunset and sunrise (polar edge cases treated as night). */
export function isNighttime(date: Date): boolean {
  const times = getTimes(date, LATITUDE, LONGITUDE)
  const { sunrise, sunset } = times
  if (!sunrise || !sunset) return true
  return date < sunrise || date > sunset
}
