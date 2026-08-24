import { useEffect, useState } from 'react'
import {
  Button,
  Drawer,
  Flex,
  Heading,
  IconButton,
  Slider,
  Switch,
  Text,
  VStack,
} from '@chakra-ui/react'
import { useNavigate } from 'react-router-dom'
import { FaChevronRight, FaCog, FaEllipsisH, FaLightbulb, FaPalette, FaTimes } from 'react-icons/fa'
import type { DashboardPalette } from '../lib/palette'
import type { DisplayCapabilities } from '../../shared/api-types'
import type { ManualBrightnessState } from '../hooks/useManualBrightness'
import { getDisplayCapabilities, setBrightness } from '../lib/api'

// Never let the slider black the panel out completely
const MIN_BRIGHTNESS_PCT = 10

function SectionHeader(palette: DashboardPalette, icon: React.ReactNode, title: string) {
  return (
    <Flex align="center" gap="2">
      <Flex color={palette.textSecondary}>{icon}</Flex>
      <Heading size="sm" color={palette.textPrimary}>
        {title}
      </Heading>
    </Flex>
  )
}

interface SettingsDrawerProps {
  open: boolean
  onClose: () => void
  palette: DashboardPalette
  /** Owned by App (single source of truth shared with useNightDimmer) */
  brightness: ManualBrightnessState
}

/**
 * Slide-in settings panel opened from the top-bar hamburger button.
 * Each section is self-contained; add new settings as new sections here.
 */
export default function SettingsDrawer({ open, onClose, palette, brightness }: SettingsDrawerProps) {
  const navigate = useNavigate()
  const [caps, setCaps] = useState<DisplayCapabilities | null>(null)

  // Probe hardware support once so we can explain a no-op slider
  useEffect(() => {
    getDisplayCapabilities()
      .then(setCaps)
      .catch(() => setCaps({ brightness: 'none', sleep: 'none' }))
  }, [])

  const hwDimmable = caps !== null && caps.brightness !== 'none'

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose()
      }}
      placement="end"
    >
      <Drawer.Backdrop />
      <Drawer.Positioner>
        <Drawer.Content bg={palette.cardBg} color={palette.textPrimary} maxW="sm">
          <Drawer.Header borderBottomWidth="1px" borderColor={palette.surface}>
            <Drawer.Title>
              <Flex align="center" gap="2">
                <Flex color={palette.textSecondary}>
                  <FaCog />
                </Flex>
                <Heading size="md" color={palette.textPrimary}>
                  Settings
                </Heading>
              </Flex>
            </Drawer.Title>
            <Drawer.CloseTrigger asChild>
              <IconButton aria-label="Close settings" variant="ghost" size="sm">
                <FaTimes />
              </IconButton>
            </Drawer.CloseTrigger>
          </Drawer.Header>

          <Drawer.Body>
            <VStack gap="6" align="stretch">

              {/* Theming */}
              <VStack gap="4" align="stretch">
                {SectionHeader(palette, <FaPalette />, 'Theming')}
                <Button
                  variant="outline"
                  justifyContent="space-between"
                  size="sm"
                  onClick={() => {
                    onClose()
                    navigate('/themes')
                  }}
                >
                  Custom themes
                  <FaChevronRight />
                </Button>
                <Text fontSize="xs" color={palette.textMuted} mt="-3">
                  Create your own palettes and add them to the theme cycle.
                </Text>
              </VStack>

              {/* Display */}
              <VStack gap="4" align="stretch">
                {SectionHeader(palette, <FaLightbulb />, 'Display')}

                <Flex justify="space-between" align="center" gap="4">
                  <VStack gap="0" align="start">
                    <Text fontSize="sm">Auto brightness</Text>
                    <Text fontSize="xs" color={palette.textMuted}>
                      Follows day/night schedule
                    </Text>
                  </VStack>
                  <Switch.Root
                    checked={brightness.auto}
                    onCheckedChange={(details) => brightness.setAuto(details.checked)}
                  >
                    <Switch.HiddenInput />
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                  </Switch.Root>
                </Flex>

                <VStack gap="2" align="stretch" opacity={brightness.auto ? 0.45 : 1}>
                  <Flex justify="space-between" align="center">
                    <Text fontSize="sm">Brightness</Text>
                    <Text fontSize="sm" color={palette.textSecondary}>
                      {brightness.percent}%
                    </Text>
                  </Flex>
                  <Slider.Root
                    value={[brightness.percent]}
                    min={MIN_BRIGHTNESS_PCT}
                    max={100}
                    step={5}
                    disabled={brightness.auto}
                    onValueChange={(details) => brightness.setPercent(details.value[0])}
                    onValueChangeEnd={(details) => {
                      if (!brightness.auto) {
                        void setBrightness(details.value[0]).catch(() => {})
                      }
                    }}
                  >
                    <Slider.Control cursor={brightness.auto ? 'not-allowed' : 'pointer'}>
                      <Slider.Track bg={palette.surface}>
                        <Slider.Range bg={palette.surfaceActive} />
                      </Slider.Track>
                      <Slider.Thumb index={0} borderRadius="full" outline="none" />
                    </Slider.Control>
                  </Slider.Root>
                  {!hwDimmable && (
                    <Text fontSize="xs" color={palette.textMuted}>
                      Hardware brightness control not detected — this setting has no
                      effect on this display.
                    </Text>
                  )}
                </VStack>
              </VStack>

              {/* Future settings go here — add a section per topic */}
              <VStack gap="4" align="stretch">
                {SectionHeader(palette, <FaEllipsisH />, 'More')}
                <Text fontSize="sm" color={palette.textMuted}>
                  More settings coming soon.
                </Text>
              </VStack>

            </VStack>
          </Drawer.Body>
        </Drawer.Content>
      </Drawer.Positioner>
    </Drawer.Root>
  )
}
