import { ArrowRight, MessageCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { navigate, useApp, type Translate } from '../app-state'
import {
  conversationModes,
  conversationReply,
  scenarios,
  type ConversationMode,
  type Scenario,
} from '../domain/conversation'
import { makeEvent } from '../domain/learning'
import { AudioButton, Back, LinkButton, PageTitle } from '../ui'

const modeNames: Record<ConversationMode, [string, string]> = {
  free: ['Free conversation', 'Conversa livre'],
  guided: ['Guided conversation', 'Conversa guiada'],
  roleplay: ['Roleplay', 'Simulação'],
}
const scenarioNames: Record<Scenario, [string, string]> = {
  cafe: ['At a café', 'No café'],
  travel: ['At the station', 'Na estação'],
  interview: ['Job interview', 'Entrevista de emprego'],
}

function starter(t: Translate, mode: ConversationMode, scenario: Scenario) {
  if (mode === 'free')
    return t(
      'Start with a topic or a question in English.',
      'Comece com um assunto ou uma pergunta em inglês.',
    )
  if (mode === 'guided')
    return t(
      'Tell your tutor about something you did this week.',
      'Conte ao tutor algo que você fez nesta semana.',
    )
  if (scenario === 'cafe')
    return t(
      'You’ve just walked into a café. Order something you’d like to drink.',
      'Você acabou de entrar em um café. Peça algo que gostaria de beber.',
    )
  if (scenario === 'travel')
    return t(
      'Ask the station attendant how to get to Brighton.',
      'Pergunte ao atendente da estação como chegar a Brighton.',
    )
  return t(
    'Introduce yourself and describe a project you’re proud of.',
    'Apresente-se e descreva um projeto de que se orgulha.',
  )
}

export function ConversationPage({ thread }: { thread?: string }) {
  const { account, journal, record, t } = useApp()
  const conversations = journal.events.filter((event) => event.kind === 'conversation')
  const entries = thread ? conversations.filter((event) => event.thread === thread) : []
  const first = entries[0]
  const [mode, setMode] = useState<ConversationMode>(first?.mode ?? 'free')
  const [scenario, setScenario] = useState<Scenario>(first?.scenario ?? 'cafe')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<number | null>(null)
  const request = useRef<AbortController>(null)
  useEffect(() => () => request.current?.abort(), [])

  const send = async () => {
    if (!account.user) return
    setError(null)
    setBusy(true)
    request.current = new AbortController()
    const signal = request.current.signal
    const message = draft.trim()
    try {
      const response = await fetch('/api/tutor/conversation', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-seyluno-account': account.user.id },
        body: JSON.stringify({
          mode,
          scenario,
          level: journal.profile?.level ?? 'A2',
          history: entries.slice(-6).map((entry) => entry.turn),
          message,
        }),
        signal: AbortSignal.any([signal, AbortSignal.timeout(16_000)]),
      })
      if (!response.ok) {
        setError(response.status)
        return
      }
      const { reply } = conversationReply.parse(await response.json())
      if (signal.aborted) return
      const id = thread ?? crypto.randomUUID()
      record(
        makeEvent({
          kind: 'conversation',
          thread: id,
          mode,
          scenario,
          turn: { learner: message, coach: reply },
        }),
      )
      setDraft('')
      if (!thread) navigate(`/tutor/conversation/${id}`)
    } catch {
      if (!signal.aborted) setError(503)
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  const recent = [
    ...new Map([...conversations].reverse().map((event) => [event.thread, event])).values(),
  ].slice(0, 10)
  return (
    <div className="narrow">
      <Back to="/tutor">{t('Writing coach', 'Treino de escrita')}</Back>
      <PageTitle
        title={t('English conversations', 'Conversas em inglês')}
        description={t(
          'Practice what you would say and keep the conversation going.',
          'Pratique o que você diria e continue a conversa.',
        )}
      />
      {entries.length > 0 && (
        <ol className="conversation-transcript">
          {entries.map(({ id, turn }, index) => (
            <li key={id}>
              <p className="kicker">{t('You', 'Você')}</p>
              <p lang="en">{turn.learner}</p>
              <p className="kicker">{t('Tutor', 'Tutor')}</p>
              <p lang="en">{turn.coach}</p>
              {index === entries.length - 1 && <AudioButton text={turn.coach} />}
            </li>
          ))}
        </ol>
      )}
      {account.ai ? (
        <form
          className="paper form-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy && draft.trim()) void send()
          }}
        >
          {!entries.length && (
            <div className="field-grid">
              <label>
                {t('Conversation type', 'Tipo de conversa')}
                <select
                  value={mode}
                  onChange={(event) => setMode(event.target.value as ConversationMode)}
                >
                  {conversationModes.map((item) => (
                    <option key={item} value={item}>
                      {t(...modeNames[item])}
                    </option>
                  ))}
                </select>
              </label>
              {mode === 'roleplay' && (
                <label>
                  {t('Scenario', 'Cenário')}
                  <select
                    value={scenario}
                    onChange={(event) => setScenario(event.target.value as Scenario)}
                  >
                    {scenarios.map((item) => (
                      <option key={item} value={item}>
                        {t(...scenarioNames[item])}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          {!entries.length && <p>{starter(t, mode, scenario)}</p>}
          <label>
            {t('Your message', 'Sua mensagem')}
            <textarea
              lang="en"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              required
              rows={3}
              maxLength={1200}
            />
          </label>
          <p className="muted">
            {t(
              'AI mode · Sends your message and the recent conversation to the configured tutor provider.',
              'Modo IA · Envia sua mensagem e o trecho recente da conversa ao provedor configurado.',
            )}
          </p>
          {error && (
            <p className="error" role="alert">
              {error === 429
                ? t('Today’s tutor limit has been reached.', 'O limite de hoje do tutor foi atingido.')
                : t(
                    'The tutor could not reply. Your message is still here.',
                    'O tutor não conseguiu responder. Sua mensagem continua aqui.',
                  )}
            </p>
          )}
          <div className="actions">
            <button className="button button-primary" disabled={busy || !draft.trim()}>
              {busy
                ? t('Waiting for reply…', 'Aguardando resposta…')
                : t('Send message', 'Enviar mensagem')}
              <ArrowRight />
            </button>
            {busy && (
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  request.current?.abort()
                  setBusy(false)
                }}
              >
                {t('Stop request', 'Parar solicitação')}
              </button>
            )}
            {thread && (
              <a className="text-link" href="#/tutor/conversation">
                {t('New conversation', 'Nova conversa')}
              </a>
            )}
          </div>
        </form>
      ) : (
        <div className="paper form-stack">
          <p>
            {t(
              'Conversation practice requires a signed-in account and a configured AI provider.',
              'A prática de conversação requer uma conta conectada e um provedor de IA configurado.',
            )}
          </p>
          <LinkButton to="/tutor">
            {t('Practice with the writing coach', 'Praticar com o tutor de escrita')}
          </LinkButton>
        </div>
      )}
      {recent.length > 0 && (
        <section className="history">
          <h2>{t('Conversation history', 'Histórico de conversas')}</h2>
          <div className="feature-stack">
            {recent.map((event) => (
              <a key={event.thread} className="feature" href={`#/tutor/conversation/${event.thread}`}>
                <span className="feature-icon">
                  <MessageCircle />
                </span>
                <div>
                  <h3>{t(...modeNames[event.mode])}</h3>
                  <p lang="en">{event.turn.learner}</p>
                </div>
                <ArrowRight className="feature-arrow" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
