import { useEffect, useRef, useState } from 'react'
import { Box, Flex, Spinner, Text } from '@chakra-ui/react'
import {
  FaBolt,
  FaClock,
  FaHdd,
  FaMemory,
  FaMicrochip,
  FaWifi,
} from 'react-icons/fa'
import type { SystemStats } from '../../shared/api-types'
import type { DashboardPalette } from '../lib/palette'
import { getStats } from '../lib/api'

const POLL_MS = 5000

interface WhRecord {
  date: string
  wh: number
  lastTs: number
}

const WH_STORAGE_KEY = 'dashboard.power-wh-today'

function todayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function readWh(): WhRecord {
  try {
    const raw = localStorage.getItem(WH_STORAGE_KEY)
    if (raw) {
      const rec = JSON.parse(raw) as WhRecord
      if (rec.date === todayKey(new Date())) return rec
    }
  } catch {
    // fall through to fresh record
  }
  return { date: todayKey(new Date()), wh: 0, lastTs: Date.now() }
}

function writeWh(rec: WhRecord): void {
  try {
    localStorage.setItem(WH_STORAGE_KEY, JSON.stringify(rec))
  } catch {
    // storage full/unavailable — accumulation just resets on reload
  }
}

function tempColor(tempC: number): string {
  if (tempC >= 75) return 'red.400'
  if (tempC >= 60) return 'yellow.400'
  return 'green.400'
}

function formatUptime(s: number): string {
  const days = Math.floor(s / 86400)
  const hours = Math.floor((s % 86400) / 3600)
  const mins = Math.floor((s % 3600) / 60)
  return days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
}

interface StatRowProps {
  icon: React.ReactNode
  label: string
  value: string
  barPct?: number
  barColor?: string
  palette: DashboardPalette
}

function StatRow({ icon, label, value, barPct, barColor, palette }: StatRowProps) {
  return (
    <Box>
      <Flex justify="space-between" align="center">
        <Flex align="center" gap="2" color={palette.textSecondary}>
          {icon}
          <Text fontSize="sm">{label}</Text>
        </Flex>
        <Text fontSize="sm" fontWeight="semibold" color={palette.textPrimary}>
          {value}
        </Text>
      </Flex>
      {barPct !== undefined && (
        <Box bg={palette.surface} borderRadius="full" h="1.5" mt="1.5">
          <Box
            bg={barColor ?? 'purple.500'}
            borderRadius="full"
            h="full"
            w={`${Math.max(0, Math.min(100, barPct))}%`}
            transition="width 0.6s ease"
          />
        </Box>
      )}
    </Box>
  )
}

interface SystemStatsCardProps {
  palette: DashboardPalette
}

export default function SystemStatsCard({ palette }: SystemStatsCardProps) {
  const [stats, setStats] = useState<SystemStats | null>(null)
  const [failed, setFailed] = useState(false)
  const whRecordRef = useRef<WhRecord | null>(null)
  const [whToday, setWhToday] = useState<number>(() => readWh().wh)

  useEffect(() => {
    let alive = true

    const poll = async (): Promise<void> => {
      try {
        const s = await getStats()
        if (!alive) return
        setFailed(false)
        setStats(s)

        // Accumulate estimated energy for the day (battery-sizing data later).
        const now = Date.now()
        const rec = whRecordRef.current ?? readWh()
        const dtHours = Math.min((now - rec.lastTs) / 3_600_000, 0.25) // cap gaps
        rec.wh += s.power.watts * dtHours
        rec.lastTs = now
        whRecordRef.current = rec
        writeWh(rec)
        setWhToday(rec.wh)
      } catch {
        if (alive) setFailed(true)
      }
    }

    void poll()
    const timer = setInterval(poll, POLL_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  const cardBg = palette.cardBg
  const textPrimary = palette.textPrimary

  return (
    <Box bg={cardBg} p="6" borderRadius="xl" boxShadow="md" w="full" transition="background 0.3s ease">
      <Flex justify="space-between" align="center" mb="4">
        <Flex align="center" gap="3">
          <Box fontSize="2xl" color="purple.500">
            <FaMicrochip />
          </Box>
          <Text fontSize="lg" fontWeight="bold" color={textPrimary}>
            System
          </Text>
        </Flex>
        {stats?.cpu.tempC != null && (
          <Text
            fontSize="sm"
            fontWeight="bold"
            px="2.5"
            py="0.5"
            borderRadius="full"
            bg={palette.surface}
            color={tempColor(stats.cpu.tempC)}
          >
            {stats.cpu.tempC.toFixed(1)}°C
          </Text>
        )}
      </Flex>

      {failed && !stats ? (
        <Text fontSize="sm" color={palette.textMuted}>
          Companion API offline — run `npm run dev:server` on the Pi.
        </Text>
      ) : stats === null ? (
        <Spinner color="purple.500" />
      ) : (
        <Flex direction="column" gap="3">
          <StatRow
            palette={palette}
            icon={<FaBolt />}
            label="Power draw"
            value={`${stats.power.watts.toFixed(1)} W · ${Math.round(whToday)} Wh today`}
            barPct={(stats.power.watts / 8) * 100}
            barColor="yellow.400"
          />
          <StatRow
            palette={palette}
            icon={<FaMicrochip />}
            label={`CPU load (${stats.cpu.cores} cores)`}
            value={stats.cpu.loadAvg[0].toFixed(2)}
            barPct={(stats.cpu.loadAvg[0] / stats.cpu.cores) * 100}
            barColor={
              stats.cpu.loadAvg[0] > stats.cpu.cores * 0.9 ? 'red.400' : 'purple.500'
            }
          />
          <StatRow
            palette={palette}
            icon={<FaMemory />}
            label="Memory"
            value={`${(stats.mem.usedMb / 1024).toFixed(1)} / ${(stats.mem.totalMb / 1024).toFixed(1)} GB`}
            barPct={(stats.mem.usedMb / Math.max(1, stats.mem.totalMb)) * 100}
          />
          <StatRow
            palette={palette}
            icon={<FaHdd />}
            label="Disk"
            value={`${stats.disk.usedGb} / ${stats.disk.totalGb} GB`}
            barPct={stats.disk.usedPct}
            barColor={stats.disk.usedPct > 90 ? 'red.400' : 'purple.500'}
          />
          <StatRow
            palette={palette}
            icon={<FaWifi />}
            label="Network"
            value={`${stats.net.rxKbps.toFixed(0)} kB/s`}
          />
          <StatRow
            palette={palette}
            icon={<FaClock />}
            label="Uptime"
            value={formatUptime(stats.uptimeS)}
          />
        </Flex>
      )}
    </Box>
  )
}
