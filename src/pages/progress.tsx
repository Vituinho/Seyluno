import { ArrowRight, BookOpen, Download, Layers3, LogOut, MessageCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useApp, type Theme, type Translate } from '../app-state'
import { wordById } from '../domain/course'
import { dueSkills, streak, type LearningEvent } from '../domain/learning'
import { LinkButton, PageTitle } from '../ui'

function wordOutcome(event: Extract<LearningEvent, { kind: 'word' }>, t: Translate) {
  if (event.source === 'typing')
    return event.result === 'miss' ? t('Typing error', 'Erro de digitação') : t('Copied', 'Digitada')
  if (event.result === 'miss') return t('To review', 'Para revisar')
  if (event.result === 'assisted') return t('With a hint', 'Com pista')
  return t('Recalled', 'Recordada')
}

export function ProgressPage() {
  const { progress, journal, t } = useApp()
  const retained = [...progress.skills.values()].filter((skill) => skill.state === 'retained').length
  const due = dueSkills(progress).length
  const verified = [...progress.corrections.values()].filter((item) => item.verified).length
  const reading = [...progress.activities].filter((activity) => activity.endsWith(':reading')).length
  const listening = progress.activities.size - reading
  const latest = journal.events
    .filter((event) => event.kind === 'word')
    .slice(-12)
    .reverse()
  return (
    <>
      <PageTitle
        title={t('Your progress', 'Seu progresso')}
        description={t(
          'See what you’ve practiced and which words and structures are beginning to stick.',
          'Veja o que você praticou e quais palavras e estruturas está começando a fixar.',
        )}
      />
      <div className="progress-overview">
        <div>
          <p className="kicker">{t('Practice points', 'Pontos de prática')}</p>
          <strong>
            {progress.xp} <small>XP</small>
          </strong>
        </div>
        <div>
          <p className="kicker">{t('Retained over time', 'Retidos ao longo do tempo')}</p>
          <strong>{retained}</strong>
        </div>
        <div>
          <p className="kicker">{t('Ready to review', 'Prontos para revisar')}</p>
          <strong>{due}</strong>
        </div>
      </div>
      <div className="feature-stack">
        <a href="#/learn" className="feature">
          <span className="feature-icon">
            <BookOpen />
          </span>
          <div>
            <h2>{t('Reading & listening', 'Leitura e escuta')}</h2>
            <p>
              {t(
                `${progress.completed.size} ${progress.completed.size === 1 ? 'lesson' : 'lessons'}`,
                `${progress.completed.size} ${progress.completed.size === 1 ? 'lição' : 'lições'}`,
              )}
            </p>
            {progress.activities.size > 0 && (
              <p>
                {t(
                  `${reading} reading · ${listening} listening · ${progress.audioOnly.size} audio without transcript`,
                  `${reading} leitura · ${listening} escuta · ${progress.audioOnly.size} áudio sem transcrição`,
                )}
              </p>
            )}
          </div>
          <ArrowRight className="feature-arrow" />
        </a>
        <a href="#/tutor" className="feature">
          <span className="feature-icon">
            <MessageCircle />
          </span>
          <div>
            <h2>{t('Writing', 'Escrita')}</h2>
            <p>{t(`${verified} verified retries`, `${verified} novas tentativas verificadas`)}</p>
          </div>
          <ArrowRight className="feature-arrow" />
        </a>
        <a href="#/guessword" className="feature">
          <span className="feature-icon">
            <Layers3 />
          </span>
          <div>
            <h2>GuessWord</h2>
            <p>
              {t(
                `${progress.correct} correct out of ${progress.rounds}`,
                `${progress.correct} acertos em ${progress.rounds} tentativas`,
              )}
            </p>
          </div>
          <ArrowRight className="feature-arrow" />
        </a>
      </div>
      <details className="progress-streak">
        <summary>{t('How retention is counted', 'Como a retenção é medida')}</summary>
        <p>
          {t(
            'A skill counts as retained after three independent successes across scheduled reviews. A lapse schedules it for practice again.',
            'Uma habilidade conta como retida após três acertos independentes em revisões programadas. Um erro volta a colocá-la na fila de prática.',
          )}
        </p>
      </details>
      {journal.profile?.showStreak !== false && (
        <p className="progress-streak">
          {t(
            `Current streak · ${streak(progress.days)} days`,
            `Sequência atual · ${streak(progress.days)} dias`,
          )}
        </p>
      )}
      {progress.completed.size > 0 && (
        <section className="history">
          <h2>{t('Milestones', 'Marcos')}</h2>
          <p>
            {t('First lesson completed', 'Primeira lição concluída')}
            {retained > 0 && t(' · First skill retained', ' · Primeira habilidade retida')}
          </p>
        </section>
      )}
      {latest.length > 0 && (
        <section className="history">
          <h2>{t('Recent word practice', 'Prática de palavras recente')}</h2>
          <ul className="word-history">
            {latest.map((event) => (
              <li key={event.id}>
                <strong lang="en">{wordById.get(event.skill.slice(2))?.text ?? event.skill}</strong>
                <span>{wordOutcome(event, t)}</span>
                <span>{event.points} XP</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

export function SettingsPage() {
  const { account, journal, saveProfile, setLocale, setTheme, t, clear } = useApp()
  const [action, setAction] = useState<'clear' | 'delete' | null>(null)
  const [message, setMessage] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const exportData = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(journal, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'seyluno-journal.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const accountAction = async (kind: 'sign-out' | 'delete-user') => {
    if (!account.user) return
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch(`/api/auth/${kind}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-seyluno-account': account.user.id },
        body: JSON.stringify(kind === 'delete-user' ? { password } : {}),
      })
      if (!response.ok) throw new Error('Account request failed')
      setAction(null)
      setPassword('')
      await account.refresh()
      setMessage(
        kind === 'delete-user'
          ? t('Account deleted.', 'Conta excluída.')
          : t('Signed out.', 'Você saiu da conta.'),
      )
    } catch {
      setMessage(
        t(
          'Could not finish the request. Check your details and try again.',
          'Não foi possível concluir. Confira os dados e tente novamente.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="narrow">
      <PageTitle title={t('Settings', 'Configurações')} />
      {account.journalReady && (
        <section className="paper form-stack">
          <h2>{t('Learning preferences', 'Preferências de aprendizagem')}</h2>
          {journal.profile && (
            <p>
              {journal.profile.name || t('Your profile', 'Seu perfil')} · {journal.profile.level} ·{' '}
              {journal.profile.minutes} min
            </p>
          )}
          <LinkButton to="/onboarding" secondary>
            {t('Edit learning profile', 'Editar perfil de aprendizagem')}
          </LinkButton>
          <div className="field-grid">
            <label>
              {t('Interface language', 'Idioma da interface')}
              <select
                value={journal.locale}
                onChange={(event) => setLocale(event.target.value === 'pt-BR' ? 'pt-BR' : 'en')}
              >
                <option value="en">English</option>
                <option value="pt-BR">Português (Brasil)</option>
              </select>
            </label>
            <label>
              {t('Theme', 'Tema')}
              <select value={journal.theme} onChange={(event) => setTheme(event.target.value as Theme)}>
                <option value="system">{t('System', 'Sistema')}</option>
                <option value="light">{t('Light', 'Claro')}</option>
                <option value="dark">{t('Dark', 'Escuro')}</option>
              </select>
            </label>
          </div>
          {journal.profile && (
            <label className="radio-row">
              <input
                type="checkbox"
                checked={journal.profile.showStreak}
                onChange={(event) =>
                  saveProfile({ ...journal.profile!, showStreak: event.target.checked })
                }
              />
              {t('Show my streak', 'Mostrar minha sequência')}
            </label>
          )}
        </section>
      )}
      <section className="paper form-stack settings-section">
        <h2>{t('Account & privacy', 'Conta e privacidade')}</h2>
        <p>
          {account.user
            ? account.user.email
            : t(
                'Guest practice stays in this browser.',
                'A prática como visitante fica neste navegador.',
              )}
        </p>
        <p className="muted">
          {t(
            'Your journal contains learning activity, preferences, and any writing you submit. You can download it below.',
            'Seu diário inclui atividades, preferências e os textos que você enviar. Você pode baixá-lo abaixo.',
          )}
        </p>
        {account.user ? (
          <div className="actions">
            <button
              className="button button-secondary"
              disabled={!account.journalReady}
              onClick={account.importGuest}
            >
              {t('Import guest practice', 'Importar prática de visitante')}
            </button>
            <button
              className="text-link"
              type="button"
              disabled={busy}
              onClick={() => void accountAction('sign-out')}
            >
              <LogOut />
              {t('Sign out', 'Sair da conta')}
            </button>
          </div>
        ) : (
          <LinkButton to="/account" secondary>
            {t('Sign in or create an account', 'Entrar ou criar uma conta')}
          </LinkButton>
        )}
        <div className="actions">
          <button
            className="button button-secondary"
            type="button"
            disabled={!account.journalReady}
            onClick={exportData}
          >
            <Download />
            {t('Export my journal', 'Exportar meu diário')}
          </button>
          <button
            className="text-link danger"
            type="button"
            onClick={() => setAction(account.user ? 'delete' : 'clear')}
          >
            <Trash2 />
            {account.user
              ? t('Delete account', 'Excluir conta')
              : t('Clear guest data', 'Limpar dados de visitante')}
          </button>
        </div>
        {action === 'clear' && (
          <div className="feedback">
            <p>
              {t(
                'Clear this browser’s guest journal? This removes your guest progress and writing history.',
                'Limpar o diário de visitante deste navegador? Isso remove seu progresso e histórico de escrita.',
              )}
            </p>
            <div className="actions">
              <button
                className="button button-danger"
                onClick={() => {
                  clear()
                  setAction(null)
                  setMessage(t('Guest journal cleared.', 'Diário de visitante limpo.'))
                }}
              >
                {t('Clear journal', 'Limpar diário')}
              </button>
              <button className="text-link" onClick={() => setAction(null)}>
                {t('Cancel', 'Cancelar')}
              </button>
            </div>
          </div>
        )}
        {action === 'delete' && (
          <form
            className="feedback form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (password && !busy) void accountAction('delete-user')
            }}
          >
            <label>
              {t(
                'Enter your password to delete your account and account journal',
                'Digite sua senha para excluir a conta e o diário',
              )}
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <div className="actions">
              <button className="button button-danger" disabled={busy}>
                {t('Permanently delete account', 'Excluir conta permanentemente')}
              </button>
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setAction(null)
                  setPassword('')
                }}
              >
                {t('Cancel', 'Cancelar')}
              </button>
            </div>
          </form>
        )}
        {message && <p role="status">{message}</p>}
      </section>
    </div>
  )
}
