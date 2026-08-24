import { useState, useEffect } from 'react'
import { Box, Flex, Text, Spinner } from '@chakra-ui/react'
import type { DashboardPalette } from '../lib/palette'

interface WeatherData {
  temp: number
  condition: string
  humidity: number
  wind: number
}

interface WeatherCardProps {
  palette: DashboardPalette
}

interface OpenWeatherResponse {
  main: {
    temp: number
    humidity: number
  }
  weather: Array<{
    main: string
  }>
  wind: {
    speed: number
  }
}

export default function WeatherCard({ palette }: WeatherCardProps) {
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)

  const location = import.meta.env.VITE_WEATHER_LOCATION || 'Waterford,IE'

  // Dynamic colors from the resolved theme palette
  const cardBg = palette.cardBg
  const textPrimary = palette.textPrimary
  const textSecondary = palette.textSecondary
  const textMuted = palette.textMuted

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const apiKey = import.meta.env.VITE_WEATHER_API_KEY
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?q=${location}&units=metric&appid=${apiKey}`
        )
        const data = (await response.json()) as OpenWeatherResponse
        
        setWeather({
          temp: Math.round(data.main.temp),
          condition: data.weather[0].main,
          humidity: data.main.humidity,
          wind: Math.round(data.wind.speed),
        })
        setLoading(false)
      } catch (error) {
        console.error("Error fetching weather:", error)
        setLoading(false)
      }
    }

    fetchWeather()
  }, [location])

  if (loading) {
    return (
      <Box bg={cardBg} p="6" borderRadius="xl" boxShadow="md" w="full" textAlign="center">
        <Spinner color="purple.500" />
      </Box>
    )
  }

  return (
    <Box bg={cardBg} p="6" borderRadius="xl" boxShadow="md" w="full" transition="background 0.3s ease">
      <Flex justify="space-between" align="center">
        
        {/* Left Side: Big Icon & Temperature */}
        <Flex align="center" gap="4">
          <Text fontSize="4xl">☀️</Text>
          <Text fontSize="3xl" fontWeight="bold" color={textPrimary}>
            {weather ? `${weather.temp}°C` : '24°C'}
          </Text>
        </Flex>

        {/* Right Side: Smaller Info */}
        <Box textAlign="right">
          <Text fontSize="sm" fontWeight="semibold" color={textSecondary}>
            {location.replace(',IE', '')}
          </Text>
          <Text fontSize="sm" fontWeight="semibold" color={textSecondary}>
            {weather ? weather.condition : 'Sunny & Clear'}
          </Text>
          <Text fontSize="xs" color={textMuted}>
            Humidity: {weather ? weather.humidity : '45'}%
          </Text>
          <Text fontSize="xs" color={textMuted}>
            Wind: {weather ? weather.wind : '12'} km/h
          </Text>
        </Box>

      </Flex>
    </Box>
  )
}