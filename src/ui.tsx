import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  Coffee,
  House,
  Layers3,
  MessageCircle,
  Moon,
  Settings2,
  Sun,
  Volume2,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useApp } from './app-state'

export const cafeArt = '/assets/corner-cafe.jpg'

export function Brand() {
  const { t } = useApp()
  return (
    <a className="brand" href="#/" aria-label={t('Seyluno home', 'Início do Seyluno')}>
      <img src="/icon.svg" width="36" height="36" alt="" />
      <span>
        Seyluno<span className="brand-dot">.</span>
      </span>
    </a>
  )
}

export function LocaleControl() {
  const { account, journal, setLocale, t } = useApp()
  return (
    <label className="locale-control">
      <span className="sr-only">{t('Interface language', 'Idioma da interface')}</span>
      <select
        value={journal.locale}
        disabled={!account.journalReady}
        onChange={(event) => setLocale(event.target.value === 'pt-BR' ? 'pt-BR' : 'en')}
      >
        <option value="en">EN</option>
        <option value="pt-BR">PT-BR</option>
      </select>
    </label>
  )
}

export function ThemeControl() {
  const { account, journal, setTheme, t } = useApp()
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  const dark = journal.theme === 'dark' || (journal.theme === 'system' && systemDark)
  return (
    <button
      type="button"
      className="icon-button"
      disabled={!account.journalReady}
      aria-label={
        dark ? t('Use light theme', 'Usar tema claro') : t('Use dark theme', 'Usar tema escuro')
      }
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}

const links = [
  { path: '/today', en: 'Today', pt: 'Hoje', icon: House },
  { path: '/learn', en: 'Lessons', pt: 'Lições', icon: BookOpen },
  { path: '/tutor', en: 'Tutor', pt: 'Tutor', icon: MessageCircle },
  { path: '/guessword', en: 'GuessWord', pt: 'GuessWord', icon: Layers3 },
  { path: '/progress', en: 'Progress', pt: 'Progresso', icon: ChartNoAxesColumnIncreasing },
] as const

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const { journal, t } = useApp()
  return (
    <div className="shell">
      <aside className="rail">
        <Brand />
        <nav className="rail-nav" aria-label={t('Practice', 'Prática')}>
          {links.map(({ path: to, en, pt, icon: Icon }) => (
            <a
              key={to}
              href={`#${to}`}
              aria-current={path === to || path.startsWith(`${to}/`) ? 'page' : undefined}
            >
              <Icon />
              <span>{t(en, pt)}</span>
            </a>
          ))}
        </nav>
        <a
          className="rail-settings"
          href="#/settings"
          aria-current={path === '/settings' ? 'page' : undefined}
        >
          <Settings2 />
          {t('Settings', 'Configurações')}
        </a>
      </aside>
      <div className="shell-content">
        <header className="workspace-header">
          <div className="workspace-course">
            <span className="course-mark" aria-hidden="true">
              En
            </span>
            <span>{t('English course', 'Curso de inglês')}</span>
          </div>
          <div className="header-actions">
            <LocaleControl />
            <ThemeControl />
            <a
              className="avatar"
              href="#/settings"
              aria-label={t('Profile and settings', 'Perfil e configurações')}
            >
              {journal.profile?.name.trim().slice(0, 1).toLocaleUpperCase() || 'S'}
            </a>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="workspace-main">
          {children}
        </main>
      </div>
    </div>
  )
}

export function PageTitle({
  label,
  title,
  description,
}: {
  label?: string
  title: string
  description?: string
}) {
  useEffect(() => {
    document.title = `${title} · Seyluno`
  }, [title])
  return (
    <header className="page-title">
      {label && <p className="kicker">{label}</p>}
      <h1>{title}</h1>
      {description && <p className="lede">{description}</p>}
    </header>
  )
}

export function LinkButton({
  to,
  children,
  secondary = false,
}: {
  to: string
  children: ReactNode
  secondary?: boolean
}) {
  return (
    <a className={`button ${secondary ? 'button-secondary' : 'button-primary'}`} href={`#${to}`}>
      {children}
      <ArrowRight aria-hidden="true" />
    </a>
  )
}

export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="back-link" href={`#${to}`}>
      <ArrowLeft aria-hidden="true" />
      {children}
    </a>
  )
}

export function AudioButton({
  text,
  label,
  onPlayback,
}: {
  text: string
  label?: string
  onPlayback?: () => void
}) {
  const { t } = useApp()
  const [speaking, setSpeaking] = useState(false)
  const [failed, setFailed] = useState(false)
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
  useEffect(
    () => () => {
      if (supported) window.speechSynthesis.cancel()
    },
    [supported, text],
  )
  const play = () => {
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      return
    }
    setFailed(false)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-GB'
    utterance.rate = 0.88
    const english = speechSynthesis.getVoices().filter((voice) => voice.lang.startsWith('en'))
    utterance.voice = english.find((voice) => voice.lang === 'en-GB') ?? english[0] ?? null
    utterance.onend = () => setSpeaking(false)
    if (onPlayback) utterance.onstart = onPlayback
    utterance.onerror = (event) => {
      setSpeaking(false)
      setFailed(event.error !== 'canceled' && event.error !== 'interrupted')
    }
    setSpeaking(true)
    try {
      speechSynthesis.speak(utterance)
    } catch {
      setSpeaking(false)
      setFailed(true)
    }
  }
  if (!supported)
    return (
      <p className="muted">
        {t('Browser audio is unavailable.', 'O áudio do navegador está indisponível.')}
      </p>
    )
  return (
    <div className="audio-control">
      <button className="button button-secondary" onClick={play} type="button">
        {speaking ? <AudioLines /> : <Volume2 />}
        {speaking
          ? t('Stop audio', 'Parar áudio')
          : (label ?? t('Play browser audio', 'Ouvir áudio do navegador'))}
      </button>
      {failed && (
        <p className="error" role="status">
          {t(
            'Audio could not play on this device.',
            'Não foi possível reproduzir o áudio neste dispositivo.',
          )}
        </p>
      )}
    </div>
  )
}

export function CafeFigure({ caption = false }: { caption?: boolean }) {
  const { t } = useApp()
  return (
    <figure className="cafe-figure">
      <img
        src={cafeArt}
        width="1536"
        height="1024"
        alt={t(
          'Two friends talk outside a corner café in London.',
          'Duas pessoas conversam em um café de esquina em Londres.',
        )}
      />
      {caption && (
        <figcaption>
          <Coffee aria-hidden="true" />
          {t('Scene from “At the corner café”', 'Cena de “No café da esquina”')}
        </figcaption>
      )}
    </figure>
  )
}
