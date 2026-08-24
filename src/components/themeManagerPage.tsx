import { useEffect, useState } from 'react'
import {
  Box,
  Button,
  ColorPicker,
  Container,
  Flex,
  Heading,
  IconButton,
  Input,
  parseColor,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react'
import { useNavigate } from 'react-router-dom'
import {
  FaArrowLeft,
  FaCheck,
  FaPalette,
  FaPen,
  FaPlus,
  FaTimes,
  FaTrash,
} from 'react-icons/fa'
import type { DashboardPalette, PaletteColors } from '../lib/palette'
import type { CustomTheme, CustomThemesState } from '../hooks/useCustomThemes'
import type { ThemeMode } from '../hooks/useThemeMode'

const HEX_RE = /^#[0-9a-fA-F]{6}$/
const FALLBACK_HEX = '#808080'

/** parseColor for picker internals; tolerates in-progress hex input */
function toColor(hex: string) {
  return parseColor(HEX_RE.test(hex) ? hex : FALLBACK_HEX)!
}

const COLOR_FIELDS: { key: keyof PaletteColors; label: string }[] = [
  { key: 'bg', label: 'Background' },
  { key: 'cardBg', label: 'Card background' },
  { key: 'surface', label: 'Surface' },
  { key: 'surfaceHover', label: 'Surface hover' },
  { key: 'surfaceActive', label: 'Surface active' },
  { key: 'textPrimary', label: 'Text primary' },
  { key: 'textSecondary', label: 'Text secondary' },
  { key: 'textMuted', label: 'Text muted' },
]

function stripIsDark(palette: DashboardPalette): PaletteColors {
  return {
    bg: palette.bg,
    cardBg: palette.cardBg,
    surface: palette.surface,
    surfaceHover: palette.surfaceHover,
    surfaceActive: palette.surfaceActive,
    textPrimary: palette.textPrimary,
    textSecondary: palette.textSecondary,
    textMuted: palette.textMuted,
  }
}

interface Draft {
  name: string
  colors: PaletteColors
}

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

/** One named color slot: hex input + popup picker */
function ColorRow(palette: DashboardPalette, field: (typeof COLOR_FIELDS)[number], value: string, onChange: (hex: string) => void) {
  return (
    <Flex align="center" justify="space-between" gap="3">
      <Text fontSize="sm" color={palette.textSecondary}>
        {field.label}
      </Text>
      <Flex align="center" gap="2">
        <Input
          size="sm"
          w="7.5rem"
          fontFamily="mono"
          value={value}
          aria-label={`${field.label} hex value`}
          onChange={(e) => onChange(e.target.value)}
        />
        <ColorPicker.Root
          value={toColor(value)}
          format="hsba"
          onValueChange={(details) => onChange(details.value.toString('hex'))}
        >
          <ColorPicker.HiddenInput />
          <ColorPicker.Control>
            <ColorPicker.Trigger
              aria-label={`Pick ${field.label.toLowerCase()}`}
              p="1"
              borderRadius="md"
              borderWidth="1px"
              borderColor={palette.surface}
            >
              <ColorPicker.ValueSwatch boxSize="7" borderRadius="sm" />
            </ColorPicker.Trigger>
          </ColorPicker.Control>
          <ColorPicker.Positioner>
            <ColorPicker.Content p="3" borderRadius="lg" bg={palette.cardBg} borderWidth="1px" borderColor={palette.surface}>
              <VStack gap="3" align="stretch">
                <ColorPicker.Area>
                  <ColorPicker.AreaBackground />
                  <ColorPicker.AreaThumb />
                </ColorPicker.Area>
                <ColorPicker.ChannelSlider channel="hue">
                  <ColorPicker.ChannelSliderTrack />
                  <ColorPicker.ChannelSliderThumb />
                </ColorPicker.ChannelSlider>
              </VStack>
            </ColorPicker.Content>
          </ColorPicker.Positioner>
        </ColorPicker.Root>
      </Flex>
    </Flex>
  )
}

/** Abstract mini-dashboard mock so contrast issues are visible before saving */
function ThemePreview({ colors }: { colors: PaletteColors }) {
  return (
    <Box bg={colors.bg} p="4" borderRadius="xl">
      {/* Mock top bar */}
      <Flex justify="space-between" align="center" mb="4">
        <VStack gap="1" align="start">
          <Box h="3" w="28" borderRadius="sm" bg={colors.textPrimary} opacity={0.85} />
          <Box h="2" w="16" borderRadius="sm" bg={colors.textMuted} />
        </VStack>
        <Box boxSize="6" borderRadius="full" bg={colors.surfaceActive} />
      </Flex>
      {/* Mock widget cards */}
      <SimpleGrid columns={2} gap="3">
        {[0, 1, 2, 3].map((i) => (
          <Flex
            key={i}
            direction="column"
            gap="2"
            bg={colors.cardBg}
            p="3"
            borderRadius="xl"
            boxShadow="md"
          >
            <Flex align="center" gap="2">
              <Box boxSize="3" borderRadius="full" bg={colors.textSecondary} />
              <Box h="2" w="60%" borderRadius="sm" bg={colors.textSecondary} />
            </Flex>
            <Box h="6" w="70%" borderRadius="sm" bg={colors.surfaceActive} />
            <Box h="2" w="90%" borderRadius="sm" bg={colors.textMuted} />
          </Flex>
        ))}
      </SimpleGrid>
    </Box>
  )
}

interface ThemeManagerPageProps {
  /** Currently active palette (used for page chrome + "start from current") */
  palette: DashboardPalette
  customThemes: CustomThemesState
  activeMode: ThemeMode
}

/**
 * Create / edit / delete user-defined themes. Saved themes join the top-bar
 * theme cycler on the dashboard automatically.
 */
export default function ThemeManagerPage({ palette, customThemes, activeMode }: ThemeManagerPageProps) {
  const navigate = useNavigate()

  // null = list view, 'new' = creating, otherwise = editing that theme id
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({ name: '', colors: stripIsDark(palette) })
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Auto-cancel the delete confirmation after a moment
  useEffect(() => {
    if (!confirmDeleteId) return
    const timer = setTimeout(() => setConfirmDeleteId(null), 3000)
    return () => clearTimeout(timer)
  }, [confirmDeleteId])

  const trimmedName = draft.name.trim()
  const nameTaken =
    editingId === 'new'
      ? customThemes.themes.some((t) => t.name.toLowerCase() === trimmedName.toLowerCase())
      : customThemes.themes.some(
          (t) => t.id !== editingId && t.name.toLowerCase() === trimmedName.toLowerCase(),
        )
  const nameValid = trimmedName.length > 0 && !nameTaken
  // Hex inputs are free-typed; block saving half-written colors
  const colorsValid = COLOR_FIELDS.every((f) => HEX_RE.test(draft.colors[f.key]))

  const openCreate = (): void => {
    setDraft({ name: '', colors: stripIsDark(palette) })
    setEditingId('new')
  }

  const openEdit = (theme: CustomTheme): void => {
    setDraft({ name: theme.name, colors: { ...theme.colors } })
    setEditingId(theme.id)
  }

  const closeEditor = (): void => {
    setEditingId(null)
    setConfirmDeleteId(null)
  }

  const save = (): void => {
    if (!nameValid || !colorsValid) return
    if (editingId === 'new') {
      customThemes.addTheme(trimmedName, draft.colors)
    } else if (editingId !== null) {
      customThemes.updateTheme(editingId, { name: trimmedName, colors: draft.colors })
    }
    closeEditor()
  }

  const removeTheme = (id: string): void => {
    if (confirmDeleteId === id) {
      customThemes.removeTheme(id)
      setConfirmDeleteId(null)
      if (editingId === id) closeEditor()
    } else {
      setConfirmDeleteId(id)
    }
  }

  return (
    <Box bg={palette.bg} minH="100vh" w="100vw" p="6" transition="background 1s ease">
      <Container maxW="container.lg">
        <VStack w="full" align="stretch" gap="5">

          {/* Top bar */}
          <Flex align="center" gap="3">
            <IconButton
              aria-label="Back to dashboard"
              title="Back to dashboard"
              onClick={() => navigate('/')}
              size="sm"
            >
              <FaArrowLeft />
            </IconButton>
            <Box>
              <Heading size="lg" color={palette.textPrimary}>
                Custom Themes
              </Heading>
              <Text fontSize="sm" color={palette.textSecondary}>
                Create your own palettes — they join the theme cycle
              </Text>
            </Box>
          </Flex>

          {editingId === null ? (
            <>
              {/* List of saved themes */}
              {SectionHeader(palette, <FaPalette />, 'Your themes')}
              {customThemes.themes.length === 0 && (
                <Text fontSize="sm" color={palette.textMuted}>
                  No custom themes yet.
                </Text>
              )}
              <VStack gap="3" align="stretch">
                {customThemes.themes.map((theme) => (
                  <Flex
                    key={theme.id}
                    align="center"
                    gap="3"
                    p="3"
                    borderRadius="lg"
                    borderWidth="1px"
                    borderColor={palette.surface}
                    bg={palette.cardBg}
                  >
                    {/* Swatch strip */}
                    <Flex>
                      {[theme.colors.bg, theme.colors.cardBg, theme.colors.surface, theme.colors.surfaceActive, theme.colors.textPrimary].map(
                        (color, i) => (
                          <Box
                            key={i}
                            boxSize="5"
                            borderRadius="full"
                            bg={color}
                            borderWidth="1px"
                            borderColor={palette.surface}
                            mr="-1"
                          />
                        ),
                      )}
                    </Flex>
                    <VStack gap="0" align="start" flex="1" minW="0">
                      <Text fontSize="sm" color={palette.textPrimary} truncate>
                        {theme.name}
                      </Text>
                      {activeMode === `custom:${theme.id}` && (
                        <Text fontSize="xs" color={palette.textSecondary}>
                          Active
                        </Text>
                      )}
                    </VStack>
                    <IconButton
                      aria-label={`Edit ${theme.name}`}
                      title="Edit"
                      size="xs"
                      variant="ghost"
                      onClick={() => openEdit(theme)}
                    >
                      <FaPen />
                    </IconButton>
                    <IconButton
                      aria-label={
                        confirmDeleteId === theme.id ? `Confirm delete ${theme.name}` : `Delete ${theme.name}`
                      }
                      title={confirmDeleteId === theme.id ? 'Tap again to confirm' : 'Delete'}
                      size="xs"
                      variant="ghost"
                      onClick={() => removeTheme(theme.id)}
                    >
                      {confirmDeleteId === theme.id ? <FaCheck /> : <FaTrash />}
                    </IconButton>
                  </Flex>
                ))}
              </VStack>

              <Button
                variant="surface"
                onClick={openCreate}
                alignSelf="start"
                size="sm"
              >
                <FaPlus />
                New theme
              </Button>
            </>
          ) : (
            <>
              {/* Editor: fields left, live preview + actions right on wide screens */}
              <Flex
                direction={{ base: 'column', lg: 'row' }}
                gap="5"
                p="5"
                borderRadius="xl"
                boxShadow="md"
                bg={palette.cardBg}
              >
                <VStack flex="1" gap="4" align="stretch">
                  {SectionHeader(palette, <FaPalette />, editingId === 'new' ? 'New theme' : 'Edit theme')}
                  <VStack gap="1" align="stretch">
                    <Input
                      placeholder="Theme name"
                      value={draft.name}
                      aria-label="Theme name"
                      onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                    />
                    {!nameValid && (
                      <Text fontSize="xs" color={palette.textMuted}>
                        {trimmedName.length === 0
                          ? 'Give your theme a unique name.'
                          : 'That name is already in use.'}
                      </Text>
                    )}
                  </VStack>

                  <SimpleGrid columns={{ base: 1, md: 2 }} gapX="6" gapY="3">
                    {COLOR_FIELDS.map((field) =>
                      ColorRow(palette, field, draft.colors[field.key], (hex) =>
                        setDraft((d) => ({ ...d, colors: { ...d.colors, [field.key]: hex } })),
                      ),
                    )}
                  </SimpleGrid>

                  {!colorsValid && (
                    <Text fontSize="xs" color={palette.textMuted}>
                      Colors must be 6-digit hex values (e.g. #1e293b).
                    </Text>
                  )}
                </VStack>

                <VStack w={{ base: 'full', lg: 'sm' }} flexShrink={0} gap="3">
                  <ThemePreview colors={draft.colors} />
                  <Flex gap="3" w="full" justify="flex-end">
                    <Button variant="outline" size="sm" onClick={closeEditor}>
                      <FaTimes />
                      Cancel
                    </Button>
                    <Button
                      variant="solid"
                      size="sm"
                      disabled={!nameValid || !colorsValid}
                      onClick={save}
                    >
                      <FaCheck />
                      Save theme
                    </Button>
                  </Flex>
                </VStack>
              </Flex>
            </>
          )}

        </VStack>
      </Container>
    </Box>
  )
}
