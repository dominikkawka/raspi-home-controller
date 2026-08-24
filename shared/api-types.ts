export interface CpuStats {
  tempC: number | null
  loadAvg: [number, number, number]
  cores: number
}

export interface MemStats {
  usedMb: number
  totalMb: number
}

export interface DiskStats {
  usedGb: number
  totalGb: number
  usedPct: number
}

export interface NetStats {
  rxKbps: number
  txKbps: number
}

export interface PowerStats {
  watts: number
  source: 'estimated' | 'sensor'
}

export interface SystemStats {
  cpu: CpuStats
  mem: MemStats
  disk: DiskStats
  net: NetStats
  power: PowerStats
  uptimeS: number
}

export type DisplayBrightnessBackend = 'sysfs' | 'ddcutil' | 'none'
export type DisplaySleepBackend = 'vcgencmd' | 'none'

export interface DisplayCapabilities {
  brightness: DisplayBrightnessBackend
  sleep: DisplaySleepBackend
}

export interface BrightnessRequest {
  percent: number
}

export interface PowerRequest {
  on: boolean
}
