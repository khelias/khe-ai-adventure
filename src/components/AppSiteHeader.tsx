import { SiteHeader } from '@khelias/ui/react'
import { roomHref } from '@khelias/ui/rooms'
import type { Language } from '../game/types'
import { translations } from '../i18n/translations'

interface AppSiteHeaderProps {
  language: Language
  onLanguageChange: (next: Language) => void
}

// The KHE site header: the mark to the khe.ee front page, the rooms menu, the game's icon and
// its name (estate ADR-035 point 6). The name is no link: a tap on it would load the page again
// in the middle of a game. Opened directly or installed, only the icon, the name and the
// language show (estate ADR-035 point 11).
export function AppSiteHeader({ language, onLanguageChange }: AppSiteHeaderProps) {
  const strings = translations[language]
  return (
    <SiteHeader
      brand={{ href: roomHref('home', language), label: strings.kheHomeAria }}
      rooms={{ current: 'adventure', locale: language }}
      context={{ title: strings.appHeaderTitle }}
      product={{ root: '/adventure/' }}
      locales={[
        { code: 'et', label: 'ET', attrs: { title: strings.languageEstonian } },
        { code: 'en', label: 'EN', attrs: { title: strings.languageEnglish } },
      ]}
      activeLocale={language}
      languageLabel={strings.languageToggleLabel}
      onLocaleChange={onLanguageChange}
    />
  )
}
