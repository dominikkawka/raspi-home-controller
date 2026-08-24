import { useState } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Box, Container, Heading, SimpleGrid, Text, VStack, Flex, IconButton } from '@chakra-ui/react'
import WeatherCard from './components/weatherCard'
import ClockCard from './components/clockCard'
import SystemStatsCard from './components/systemStatsCard'
import AppsLauncherCard from './components/appsLauncherCard'
import SettingsDrawer from './components/settingsDrawer'
import ThemeManagerPage from './components/themeManagerPage'
import { FaAdjust, FaBars, FaMoon, FaPalette, FaSun } from 'react-icons/fa'
import type { DashboardPalette } from './lib/palette'
import type { ThemeMode } from './hooks/useThemeMode'
import { useThemeMode } from './hooks/useThemeMode'
import { useNightDimmer } from './hooks/useNightDimmer'
import { useManualBrightness } from './hooks/useManualBrightness'
import { useCustomThemes } from './hooks/useCustomThemes'

const MODE_ICON: Record<'auto' | 'light' | 'dark', React.ReactNode> = {
  auto: <FaAdjust />,
  light: <FaSun />,
  dark: <FaMoon />,
}

function modeIcon(mode: ThemeMode): React.ReactNode {
  if (mode === 'auto' || mode === 'light' || mode === 'dark') return MODE_ICON[mode]
  return <FaPalette />
}

function themeLabel(mode: ThemeMode, palette: DashboardPalette, customName: string | null): string {
  if (mode === 'light') return 'Light'
  if (mode === 'dark') return 'Dark'
  if (mode === 'auto') return `Auto · ${palette.isDark ? 'Dark' : 'Light'}`
  return customName ?? 'Custom'
}

interface HomePageViewProps {
  mode: ThemeMode
  palette: DashboardPalette
  modeLabel: string
  onCycleMode: () => void
  onOpenSettings: () => void
}

function HomePageView({ mode, palette, modeLabel, onCycleMode, onOpenSettings }: HomePageViewProps) {
  const textColor = palette.textPrimary
  const subTextColor = palette.textSecondary

  return (
    <Box bg={palette.bg} minH="100vh" w="100vw" p="6" overflow="hidden" transition="background 1s ease">
      <Container maxW="container.lg" h="full" centerContent>
        <VStack w="full" align="stretch">

          {/* Top Bar: Header & Theme Toggle Button */}
          <Flex justify="space-between" align="center" px="2">
            <Box>
              <Heading size="lg" color={textColor}>
                Pi Dashboard 🍇
              </Heading>
              <Text fontSize="sm" color={subTextColor}>
                Waterford, Ireland
              </Text>
            </Box>

            {/* Theme Mode Cycler: auto -> light -> dark -> customs, plus settings menu */}
            <Flex align="center" gap="3">
              <Text fontSize="xs" color={subTextColor} whiteSpace="nowrap">
                {modeLabel}
              </Text>
              <IconButton
                aria-label={`Theme mode: ${modeLabel} (tap to change)`}
                title={`Theme mode: ${modeLabel}`}
                onClick={onCycleMode}
                size="sm"
              >
                {modeIcon(mode)}
              </IconButton>
              <IconButton
                aria-label="Open settings menu"
                title="Settings"
                onClick={onOpenSettings}
                size="sm"
              >
                <FaBars />
              </IconButton>
            </Flex>
          </Flex>

          {/* Widgets Grid */}
          <SimpleGrid columns={{ base: 1, md: 2 }} gap="6" w="full">
            <WeatherCard palette={palette} />
            <ClockCard palette={palette} />
            <SystemStatsCard palette={palette} />
            <AppsLauncherCard palette={palette} />
          </SimpleGrid>

        </VStack>
      </Container>
    </Box>
  )
}

/**
 * Owns all shared app state (theme mode, brightness, night dimming, custom
 * themes) and routes between the dashboard and the theme manager.
 */
function DashboardShell() {
  const customThemes = useCustomThemes()
  // Theme mode: auto (sun-driven sky gradient) -> light -> dark -> customs
  const { mode, palette, cycleMode } = useThemeMode(customThemes.themes)

  // Brightness preference (auto schedule vs manual level), persisted
  const brightness = useManualBrightness()

  // Night dimming + overnight screen sleep (gracefully inert without the API)
  const { overlayOpacity } = useNightDimmer(true, {
    manualBrightness: brightness.auto ? null : brightness.percent,
  })

  // Settings drawer
  const [settingsOpen, setSettingsOpen] = useState(false)

  const activeCustomTheme =
    mode.startsWith('custom:')
      ? customThemes.themes.find((t) => `custom:${t.id}` === mode)
      : undefined
  const modeLabel = themeLabel(mode, palette, activeCustomTheme?.name ?? null)

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <HomePageView
              mode={mode}
              palette={palette}
              modeLabel={modeLabel}
              onCycleMode={cycleMode}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          }
        />
        <Route
          path="/themes"
          element={
            <ThemeManagerPage palette={palette} customThemes={customThemes} activeMode={mode} />
          }
        />
      </Routes>

      {/* Settings drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        palette={palette}
        brightness={brightness}
      />

      {/* Night-dim overlay (only active when the panel has no hardware brightness control) */}
      <Box
        position="fixed"
        top="0"
        left="0"
        right="0"
        bottom="0"
        bg="black"
        opacity={overlayOpacity}
        pointerEvents="none"
        transition="opacity 2s ease"
        zIndex={9999}
      />
    </>
  )
}

export default function App() {
  // Hash routing: deep-linkable while working with the statically served dist/
  return (
    <HashRouter>
      <DashboardShell />
    </HashRouter>
  )
}
