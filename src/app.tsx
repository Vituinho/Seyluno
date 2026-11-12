import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  AppProvider,
  emptyJournal,
  journalKey,
  readJournal,
  type AppState,
  type Journal,
} from './app-state'
import { lessons } from './domain/course'
import { deriveProgress, mergeEvents, practiceModes, type LearningEvent } from './domain/learning'
import { Landing, Onboarding, Today } from './pages/home'
import { LinkButton, PageTitle, Shell } from './ui'
import { loadAccountJournal } from './account-journal'

const TutorPage = lazy(() => import('./pages/tutor').then((module) => ({ default: module.TutorPage })))
const ReviewPage = lazy(() => import('./pages/tutor').then((module) => ({ default: module.ReviewPage })))
const ConversationPage = lazy(() =>
  import('./pages/conversation').then((module) => ({ default: module.ConversationPage })),
)
const GrammarPage = lazy(() =>
  import('./pages/grammar').then((module) => ({ default: module.GrammarPage })),
)
const AccountPage = lazy(() =>
  import('./pages/account').then((module) => ({ default: module.AccountPage })),
)
const LessonList = lazy(() => import('./pages/learn').then((module) => ({ default: module.LessonList })))
const LessonPage = lazy(() => import('./pages/learn').then((module) => ({ default: module.LessonPage })))
const ProgressPage = lazy(() =>
  import('./pages/progress').then((module) => ({ default: module.ProgressPage })),
)
const SettingsPage = lazy(() =>
  import('./pages/progress').then((module) => ({ default: module.SettingsPage })),
)
const GuessWordLobby = lazy(() =>
  import('./pages/game').then((module) => ({ default: module.GuessWordLobby })),
)
const GamePage = lazy(() => import('./pages/game').then((module) => ({ default: module.GamePage })))
const BattlesPage = lazy(() =>
  import('./pages/battles').then((module) => ({ default: module.BattlesPage })),
)
const SoundsPage = lazy(() =>
  import('./pages/sounds').then((module) => ({ default: module.SoundsPage })),
)

type User = NonNullable<AppState['account']['user']>
type Session = { enabled: boolean; ai: boolean; user: User | null }
type JournalPatch = Partial<Omit<Journal, 'events'>> & { events?: LearningEvent[] }
const anonymous: Session = { enabled: false, ai: false, user: null }
const subscribePath = (callback: () => void) => {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
const getPath = () => (window.location.hash.startsWith('#/') ? window.location.hash.slice(1) : '/')

export function App() {
  const [session, setSession] = useState(anonymous)
  const [loading, setLoading] = useState(true)
  const sessionRequest = useRef<AbortController>(null)
  const refresh = useCallback(async () => {
    sessionRequest.current?.abort()
    const request = new AbortController()
    sessionRequest.current = request
    setLoading(true)
    try {
      const response = await fetch('/api/session', {
        cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
      })
      if (!response.ok) throw new Error('Account service unavailable')
      const next = response.headers.get('content-type')?.includes('application/json')
        ? ((await response.json()) as Session)
        : anonymous
      if (!request.signal.aborted) setSession(next)
    } catch {
      if (!request.signal.aborted) setSession(anonymous)
    } finally {
      if (!request.signal.aborted) setLoading(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
    return () => sessionRequest.current?.abort()
  }, [refresh])
  return (
    <PracticeApp
      key={session.user?.id ?? 'guest'}
      session={session}
      loading={loading}
      refresh={refresh}
    />
  )
}

function PracticeApp({
  session,
  loading,
  refresh,
}: {
  session: Session
  loading: boolean
  refresh: () => Promise<void>
}) {
  const accountId = session.user?.id
  const signedIn = !!accountId
  const [journal, setJournal] = useState(() => (signedIn ? emptyJournal : readJournal()))
  const journalRef = useRef(journal)
  const [journalStatus, setJournalStatus] = useState<'loading' | 'ready' | 'failed'>(() =>
    signedIn ? 'loading' : 'ready',
  )
  const [journalAttempt, retryJournal] = useState(0)
  const journalReady = journalStatus === 'ready'
  const [syncError, setSyncError] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const pending = useRef<JournalPatch[]>([])
  const syncing = useRef(false)
  const path = useSyncExternalStore(subscribePath, getPath)
  const lastPath = useRef(path)
  const { locale, theme } = journal
  const t = (en: string, pt: string) => (locale === 'pt-BR' ? pt : en)
  const progress = useMemo(() => deriveProgress(journal.events), [journal.events])
  useEffect(() => {
    if (!accountId) return
    const controller = new AbortController()
    void loadAccountJournal(accountId, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        journalRef.current = next
        setJournal(next)
        setJournalStatus('ready')
      })
      .catch(() => {
        if (!controller.signal.aborted) setJournalStatus('failed')
      })
    return () => controller.abort()
  }, [accountId, journalAttempt])

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dataset.theme = theme
  }, [locale, theme])
  useEffect(() => {
    if (lastPath.current !== path) {
      window.scrollTo(0, 0)
      document.getElementById('main')?.focus({ preventScroll: true })
      lastPath.current = path
    }
    if (path === '/') document.title = 'Seyluno — Learn it. Say it. Live it.'
  }, [path])

  const flush = useCallback(async () => {
    if (syncing.current || !signedIn || !pending.current.length) return
    syncing.current = true
    try {
      while (pending.current.length) {
        const patch = pending.current[0]
        const response = await fetch('/api/journal', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json', 'x-seyluno-account': session.user!.id },
          body: JSON.stringify(patch),
          signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) throw new Error('Sync failed')
        pending.current.shift()
      }
      setSyncError(false)
    } catch {
      setSyncError(true)
    } finally {
      syncing.current = false
    }
  }, [session.user, signedIn])
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) void flush()
    }
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [flush])
  useEffect(() => {
    if (signedIn) return
    const update = (event: StorageEvent) => {
      if (event.key === journalKey || event.key === null) {
        journalRef.current = readJournal()
        setJournal(journalRef.current)
      }
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [signedIn])
  useEffect(() => {
    if (!signedIn) return
    const protect = (event: BeforeUnloadEvent) => {
      if (pending.current.length) event.preventDefault()
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [signedIn])

  const save = (patch: JournalPatch) => {
    if (!journalReady) return
    const current = journalRef.current
    const next = {
      ...current,
      ...patch,
      events: patch.events ? mergeEvents(current.events, patch.events) : current.events,
    }
    journalRef.current = next
    setJournal(next)
    if (signedIn) {
      pending.current.push(patch)
      void flush()
    } else {
      try {
        localStorage.setItem(journalKey, JSON.stringify(next))
        setSyncError(false)
      } catch {
        setSyncError(true)
      }
    }
  }
  const clear = () => {
    if (signedIn) return
    try {
      localStorage.removeItem(journalKey)
      journalRef.current = emptyJournal
      setJournal(emptyJournal)
      setSyncError(false)
    } catch {
      setSyncError(true)
    }
  }
  const value: AppState = {
    journal,
    progress,
    t,
    clear,
    saveProfile: (profile) => save({ profile }),
    record: (event) => save({ events: [event] }),
    setLocale: (locale) => save({ locale }),
    setTheme: (theme) => save({ theme }),
    account: {
      ...session,
      loading,
      refresh,
      syncError,
      journalReady,
      retrySync: () => {
        void flush()
      },
      importGuest: () => {
        if (!signedIn || !journalReady) return
        const guest = readJournal()
        const known = new Set(journalRef.current.events.map((event) => event.id))
        const additions = guest.events.filter((event) => !known.has(event.id))
        if (!journalRef.current.profile && guest.profile) save({ profile: guest.profile })
        for (let offset = 0; offset < additions.length; offset += 20)
          save({ events: additions.slice(offset, offset + 20) })
      },
    },
  }
  const skip = () => document.getElementById('main')?.focus()
  const journalNotice =
    journalStatus === 'failed' ? (
      <section className="paper form-stack" aria-label={t('Account journal', 'Diário da conta')}>
        <p role="alert">
          {t('Your account journal could not load.', 'Não foi possível carregar o diário da sua conta.')}
        </p>
        <button
          className="button button-secondary"
          type="button"
          onClick={() => {
            setJournalStatus('loading')
            retryJournal((attempt) => attempt + 1)
          }}
        >
          {t('Retry journal', 'Tentar carregar o diário')}
        </button>
        {path !== '/settings' && (
          <LinkButton to="/settings" secondary>
            {t('Account settings', 'Configurações da conta')}
          </LinkButton>
        )}
      </section>
    ) : (
      <p role="status">{t('Loading your account journal…', 'Carregando o diário da sua conta…')}</p>
    )
  return (
    <AppProvider value={value}>
      <button className="skip" onClick={skip}>
        {t('Skip to content', 'Ir para o conteúdo')}
      </button>
      {!online && (
        <div className="status-strip" role="status">
          {t(
            'You’re offline. Downloaded activities can still run on this device.',
            'Você está offline. Atividades baixadas ainda funcionam neste dispositivo.',
          )}
        </div>
      )}
      {syncError && (
        <div className="status-strip" role="status">
          {signedIn
            ? t('Some activity is waiting to sync.', 'Algumas atividades aguardam sincronização.')
            : t(
                'This browser could not save your latest activity.',
                'Este navegador não conseguiu salvar sua atividade mais recente.',
              )}{' '}
          {signedIn && (
            <button className="text-link" onClick={value.account.retrySync}>
              {t('Retry sync', 'Tentar sincronizar')}
            </button>
          )}
        </div>
      )}
      {path === '/' ? (
        <Landing />
      ) : (
        <Shell path={path}>
          <Suspense fallback={<p role="status">{t('Loading practice…', 'Carregando prática…')}</p>}>
            {!journalReady && !path.startsWith('/account') && journalNotice}
            {(journalReady || path.startsWith('/account') || path === '/settings') && (
              <Route key={path} path={path} t={t} />
            )}
          </Suspense>
        </Shell>
      )}
    </AppProvider>
  )
}

function Route({ path, t }: { path: string; t: AppState['t'] }) {
  if (path === '/today') return <Today />
  if (path === '/onboarding') return <Onboarding />
  if (path === '/learn') return <LessonList />
  if (path === '/guessword') return <GuessWordLobby />
  if (path === '/review') return <ReviewPage />
  if (path === '/tutor') return <TutorPage />
  if (path === '/progress') return <ProgressPage />
  if (path === '/settings') return <SettingsPage />
  if (path === '/account') return <AccountPage />
  if (path === '/battles') return <BattlesPage />
  const [, section, id, thread] = path.split('/')
  if (section === 'account') {
    if (thread && (id === 'activate' || id === 'recover'))
      return <AccountPage step="password" token={thread} />
    if (id === 'register' || id === 'recover' || id === 'ready') return <AccountPage step={id} />
  }
  if (section === 'tutor' && id === 'conversation') return <ConversationPage thread={thread} />
  if (section === 'tutor' && id === 'grammar') return <GrammarPage />
  if (section === 'tutor' && id === 'lesson') return <TutorPage lessonId={thread} />
  if (section === 'learn' && id === 'sounds') return <SoundsPage pairId={thread} />
  if (section === 'tutor' && id) return <TutorPage correctionId={id} />
  const lesson = section === 'learn' && lessons.find((item) => item.id === id)
  if (lesson) return <LessonPage lesson={lesson} />
  const game = section === 'guessword' && practiceModes.find((mode) => mode === id)
  if (game) return <GamePage mode={game} />
  return (
    <>
      <PageTitle title={t('Page not found', 'Página não encontrada')} />
      <LinkButton to="/today">{t('Go to today', 'Ir para hoje')}</LinkButton>
    </>
  )
}
