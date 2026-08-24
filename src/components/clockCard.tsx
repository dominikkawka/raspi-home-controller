import { useState, useEffect } from 'react'
import { Box, Flex, Text } from '@chakra-ui/react'
import { FaClock } from 'react-icons/fa'
import { getTimes } from 'suncalc'
import { LATITUDE, LONGITUDE } from '../lib/sun'
import type { DashboardPalette } from '../lib/palette'

interface ClockCardProps {
  palette: DashboardPalette
}

export default function ClockCard({ palette }: ClockCardProps) {
  const [currentTime, setCurrentTime] = useState(new Date())

  // Dynamic colors from the resolved theme palette
  const cardBg = palette.cardBg
  const textPrimary = palette.textPrimary
  const textSecondary = palette.textSecondary
  const textMuted = palette.textMuted

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const timeString = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  const dateString = currentTime.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  const times = getTimes(currentTime, LATITUDE, LONGITUDE)
  const formatTime = (d: Date | null): string =>
    d
      ? d.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—'

  return (
    <Box bg={cardBg} p="6" borderRadius="xl" boxShadow="md" w="full" transition="background 0.3s ease">
      <Flex justify="space-between" align="center">

        {/* Left Side: Big Icon & Live Time */}
        <Flex align="center" gap="4">
          <Box fontSize="4xl" color="purple.500">
            <FaClock />
          </Box>
          <Text fontSize="3xl" fontWeight="bold" color={textPrimary}>
            {timeString}
          </Text>
        </Flex>

        {/* Right Side: Smaller Info */}
        <Box textAlign="right">
          
          <Text fontSize="sm" fontWeight="semibold" color={textSecondary}>
            Live Clock
          </Text>
          <Text fontSize="xs" color={textMuted}>
            {dateString}
          </Text>
          <Text fontSize="xs" color={textMuted}>
            Sunrise @ {formatTime(times.sunrise)}
          </Text>
          <Text fontSize="xs" color={textMuted}>
            Sunset @ {formatTime(times.sunset)}
          </Text>
        </Box>

      </Flex>
    </Box>
  )
}