export const BETA_THEMES = ['dark', 'light', 'auto'] as const
export const BETA_ACCENTS = ['blue', 'coral', 'mint', 'lilac', 'mono', 'red', 'white'] as const

export type BetaTheme = (typeof BETA_THEMES)[number]
export type BetaAccent = (typeof BETA_ACCENTS)[number]
export type BetaPreferences = {theme: BetaTheme; accent: BetaAccent}

const STORAGE_KEY = 'portfolio-preferences'

export function readBetaPreferences(): BetaPreferences {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<BetaPreferences> | null
    const theme = BETA_THEMES.includes(raw?.theme as BetaTheme) ? (raw!.theme as BetaTheme) : 'dark'
    const accent = BETA_ACCENTS.includes(raw?.accent as BetaAccent) ? (raw!.accent as BetaAccent) : 'blue'
    return {theme, accent}
  } catch {
    return {theme: 'dark', accent: 'blue'}
  }
}

export function applyBetaPreferences(prefs: BetaPreferences) {
  const resolved = prefs.theme === 'auto'
    ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
    : prefs.theme
  document.documentElement.dataset.theme = resolved
  document.documentElement.dataset.accent = prefs.accent
}

export function saveBetaPreferences(next: BetaPreferences) {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, unknown>
    localStorage.setItem(STORAGE_KEY, JSON.stringify({...existing, theme: next.theme, accent: next.accent}))
  } catch { /* local storage optional */ }
  applyBetaPreferences(next)
}
