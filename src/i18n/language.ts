import { chooseLocale, readLocale, readUrlLocale, syncUrlLocale } from '@khelias/ui/locale'
import type { Language } from '../../proxy/game/types'

const LANGUAGES: readonly Language[] = ['et', 'en']
// Shared with the games launcher and khe-study on the origin.
const STORAGE_KEY = 'app_locale'

// Estonian first, in a tab and installed alike (khe-sites ADR-001 point 8). A ?lang from a link
// is shown and not stored (estate ADR-014 point 9).
export function loadInitialLanguage(): Language {
  return readLocale({ key: STORAGE_KEY, locales: LANGUAGES, fallback: 'et' })
}

// For a press on the switcher.
export function persistLanguagePreference(language: Language): void {
  chooseLocale(language, STORAGE_KEY)
}

// Going back can land on a history entry from before a language change, and its ?lang would
// outrank the stored choice on the next load.
export function keepUrlLanguage(language: Language): void {
  const fromUrl = readUrlLocale(LANGUAGES)
  if (fromUrl && fromUrl !== language) syncUrlLocale(language)
}

export function hrefWithLanguage(href: string, language: Language): string {
  const url = new URL(href, window.location.origin)
  url.searchParams.set('lang', language)
  return `${url.pathname}${url.search}${url.hash}`
}
