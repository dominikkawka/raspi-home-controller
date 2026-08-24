import { Box, Flex, Link, Text } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { SiSpotify, SiYoutube, SiAnilist } from 'react-icons/si'
import liquipediaIcon from '../assets/liquipedia.png'
import type { DashboardPalette } from '../lib/palette'

// Edit this list to add/remove app shortcuts.
interface AppEntry {
  name: string
  url: string
  icon: ReactNode
}

const APPS: AppEntry[] = [
  {
    name: 'Spotify',
    url: 'https://open.spotify.com',
    icon: <SiSpotify color="#1DB954" />,
  },
  {
    name: 'YouTube',
    url: 'https://youtube.com',
    icon: <SiYoutube color="#FF0000" />,
  },
  {
    name: 'AniList',
    url: 'https://anilist.co',
    icon: <SiAnilist color="#02A9FF" />,
  },
  {
    name: 'Liquipedia',
    url: 'https://liquipedia.net',
    icon: (
      <img
        src={liquipediaIcon}
        alt=""
        width="45"
        height="45"
        style={{ borderRadius: 4 }}
      />
    ),
  },
]

interface AppsLauncherCardProps {
  palette: DashboardPalette
}

export default function AppsLauncherCard({ palette }: AppsLauncherCardProps) {
  const cardBg = palette.cardBg
  const textPrimary = palette.textPrimary
  const textSecondary = palette.textSecondary
  const buttonBg = palette.surface
  const buttonBgHover = palette.surfaceHover
  const buttonActive = palette.surfaceActive

  return (
    <Flex
      direction="column"
      bg={cardBg}
      p="6"
      borderRadius="xl"
      boxShadow="md"
      w="full"
      transition="background 0.3s ease"
    >
      <Flex align="center" gap="3" mb="4">
        <Box fontSize="2xl" color="purple.500">
          ⚡
        </Box>
        <Text fontSize="lg" fontWeight="bold" color={textPrimary}>
          Apps
        </Text>
      </Flex>

      <Box
        display="grid"
        flex="1"
        gridTemplateColumns="1fr 1fr"
        gridTemplateRows="1fr 1fr"
        gap="3"
      >
        {APPS.map((app) => (
          <Link
            key={app.name}
            href={app.url}
            target="_blank"
            rel="noreferrer"
            display="block"
            h="full"
            _hover={{ textDecoration: 'none' }}
            _focusVisible={{ outline: '2px solid', outlineColor: 'purple.500' }}
          >
            <Flex
              align="center"
              gap="4"
              h="full"
              px="5"
              bg={buttonBg}
              borderRadius="lg"
              transition="background 0.2s ease, transform 0.1s ease"
              _hover={{ bg: buttonBgHover }}
              _active={{ bg: buttonActive, transform: 'scale(0.97)' }}
            >
              <Box fontSize="5xl" display="flex" alignItems="center">
                {app.icon}
              </Box>
              <Text fontSize="md" fontWeight="semibold" color={textSecondary}>
                {app.name}
              </Text>
            </Flex>
          </Link>
        ))}
      </Box>
    </Flex>
  )
}
