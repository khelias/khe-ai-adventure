import { SiteHeader } from '@khelias/ui/react'
import { roomHref } from '@khelias/ui/rooms'
import type { Language } from '../../proxy/game/types'
import { STRINGS } from '../strings'

interface AppSiteHeaderProps {
  language: Language
  onLanguageChange: (next: Language) => void
}

// The KHE site header: the mark to the khe.ee front page, the rooms menu with
// Games current and the game's name after the slash (estate ADR-035 point 6). Opened
// directly or installed, only the game's name and the language show (estate ADR-035 point 11).
export function AppSiteHeader({ language, onLanguageChange }: AppSiteHeaderProps) {
  const strings = STRINGS[language]
  return (
    <SiteHeader
      brand={{ href: roomHref('home', language), label: strings.homeAria }}
      rooms={{ current: 'games', locale: language }}
      context={{ title: strings.appTitle }}
      product={{ root: '/adventure/' }}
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
