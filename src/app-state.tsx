import { createContext, useContext, type ReactNode } from 'react'
import { defaultProfile, type LearningEvent, type Profile, type Progress } from './domain/learning'

export type Locale = 'en' | 'pt-BR'
export type Theme = 'system' | 'light' | 'dark'
export type Translate = (en: string, pt: string) => string
export interface Journal {
  profile: Profile | null
  events: LearningEvent[]
  locale: Locale
  theme: Theme
}

export const journalKey = 'seyluno.journal.v1'
export const emptyJournal: Journal = { profile: null, events: [], locale: 'en', theme: 'system' }

export function readJournal(): Journal {
  try {
    const text = localStorage.getItem(journalKey)
    if (text) {
      const value = JSON.parse(text) as Journal
      if (Array.isArray(value.events))
        return {
          profile: value.profile ? { ...defaultProfile, ...value.profile } : null,
          events: value.events,
          locale: value.locale === 'pt-BR' ? 'pt-BR' : 'en',
          theme: value.theme === 'dark' || value.theme === 'light' ? value.theme : 'system',
        }
    }
  } catch {
    /* An unreadable browser store must not block guest practice. */
  }
  return emptyJournal
}

export interface AppState {
  journal: Journal
  progress: Progress
  t: Translate
  saveProfile: (profile: Profile) => void
  record: (event: LearningEvent) => void
  setLocale: (locale: Locale) => void
  setTheme: (theme: Theme) => void
  clear: () => void
  account: {
    enabled: boolean
    loading: boolean
    ai: boolean
    user: { id: string; name: string; email: string } | null
    syncError: boolean
    journalReady: boolean
    refresh: () => Promise<void>
    retrySync: () => void
    importGuest: () => void
  }
}

const AppContext = createContext<AppState | null>(null)
export function AppProvider({ value, children }: { value: AppState; children: ReactNode }) {
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('Seyluno state is unavailable')
  return value
}

export function navigate(path: string) {
  window.location.hash = path
}
