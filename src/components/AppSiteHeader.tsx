import { useEffect } from 'react'
import { wireRoomsMenu } from '@khelias/ui/back'
import { SiteHeader } from '@khelias/ui/react'
import { roomHref } from '@khelias/ui/rooms'
import type { Language } from '../../proxy/game/types'
import { STRINGS } from '../strings'

export const CODE_HREF = 'https://github.com/khelias/khe-ai-adventure'

interface AppSiteHeaderProps {
  language: Language
  onLanguageChange: (next: Language) => void
}

// The KHE site header: the mark to the khe.ee front page, the rooms menu, the game's icon and
// its name (estate ADR-035 point 6). Opened directly or installed, only the icon, the name and
// the language show (estate ADR-035 point 11).
export function AppSiteHeader({ language, onLanguageChange }: AppSiteHeaderProps) {
  const strings = STRINGS[language]
  // The phone's "Back" closes the rooms menu. Here, since a room has no header.
  useEffect(() => wireRoomsMenu(), [])
  return (
    <SiteHeader
      brand={{ href: roomHref('home', language), label: strings.homeAria }}
      rooms={{ current: 'adventure', locale: language }}
      context={{ title: strings.appTitle }}
      product={{ root: '/adventure/' }}
      code={{ href: CODE_HREF }}
      locales={[
        { code: 'et', label: 'ET', attrs: { title: 'Eesti keel' } },
        { code: 'en', label: 'EN', attrs: { title: 'English' } },
      ]}
      activeLocale={language}
      languageLabel={strings.languageLabel}
      onLocaleChange={onLanguageChange}
    />
  )
}
