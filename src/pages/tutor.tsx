import { ArrowRight, Check, Flag, MessageCircle, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app-state'
import { dueSkills, makeEvent } from '../domain/learning'
import { soundPairs } from '../domain/course'
import { lessonPractice } from '../domain/lesson-practice'
import {
  demoFeedback,
  demoTransferPrompt,
  feedbackSchema,
  verificationSchema,
  verifyDemoRetry,
  normalizeRetry,
  type Feedback,
  type Verification,
} from '../domain/tutor'
import { Back, LinkButton, PageTitle } from '../ui'

const prompts = [
  {
    en: 'Tell me about an interest you have had for a while.',
    pt: 'Conte sobre um interesse que você tem há algum tempo.',
  },
  {
    en: 'Describe a place you have lived or worked since a particular year.',
    pt: 'Descreva um lugar onde você vive ou trabalha desde um certo ano.',
  },
  {
    en: 'Explain how a regular habit became part of your week.',
    pt: 'Explique como um hábito passou a fazer parte da sua semana.',
  },
]

export function TutorPage({ correctionId, lessonId }: { correctionId?: string; lessonId?: string }) {
  const { progress, record, t, account } = useApp()
  const [promptIndex, setPromptIndex] = useState(0)
  const [draft, setDraft] = useState('')
  const [context, setContext] = useState('')
  const [active, setActive] = useState<string | null>(correctionId ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [useDemo, setUseDemo] = useState(!account.ai)
  const correction = active ? progress.corrections.get(active) : null
  const prompt = (lessonId && lessonPractice[lessonId]?.prompt) || prompts[promptIndex]
  const submit = async () => {
    setBusy(true)
    setError(false)
    try {
      let feedback: Feedback
      if (useDemo || !account.ai) feedback = demoFeedback(draft.trim(), context.trim())
      else {
        const res = await fetch('/api/tutor/feedback', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-seyluno-account': account.user!.id },
          body: JSON.stringify({ original: draft.trim(), context: context.trim() }),
          signal: AbortSignal.timeout(16_000),
        })
        if (!res.ok) throw new Error('Feedback unavailable')
        feedback = feedbackSchema.parse(await res.json())
      }
      const event = makeEvent({ kind: 'feedback', feedback })
      record(event)
      setActive(event.id)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const restart = () => {
    setDraft('')
    setContext('')
    setActive(null)
    setError(false)
  }

  return (
    <div className="narrow">
      {correctionId && <Back to="/tutor">{t('Writing coach', 'Treino de escrita')}</Back>}
      <PageTitle
        label={t('Tutor', 'Tutor')}
        title={t('Write in your own words', 'Escreva com suas palavras')}
        description={t(
          'Start with a thought. Add context. Then use the feedback in a fresh sentence.',
          'Comece com uma ideia. Acrescente contexto. Depois use o feedback em uma nova frase.',
        )}
      />
      {!correctionId && (
        <div className="actions tutor-nav">
          <a className="text-link" href="#/tutor/grammar">
            {t('Grammar practice', 'Prática de gramática')}
          </a>
          <a className="text-link" href="#/tutor/conversation">
            {t('Conversation practice', 'Prática de conversação')}
          </a>
        </div>
      )}
      {correction && active ? (
        <Correction
          key={active}
          id={active}
          feedback={correction.feedback}
          reported={correction.reported}
          onRestart={restart}
        />
      ) : (
        <form
          className="paper form-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (draft.trim() && !busy) void submit()
          }}
        >
          <div className="prompt-strip">
            <MessageCircle />
            <div>
              <p className="kicker">{t('Writing prompt', 'Proposta de escrita')}</p>
              <p>{t(prompt.en, prompt.pt)}</p>
            </div>
            {!lessonId && (
              <button
                type="button"
                className="icon-button"
                onClick={() => setPromptIndex((promptIndex + 1) % prompts.length)}
                aria-label={t('Change writing prompt', 'Mudar proposta de escrita')}
              >
                <RotateCcw />
              </button>
            )}
          </div>
          <label>
            {t('Your first sentence', 'Sua primeira frase')}
            <textarea
              lang="en"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              required
              maxLength={1800}
              rows={3}
              placeholder={t('Write a sentence in English.', 'Escreva uma frase em inglês.')}
            />
          </label>
          <label>
            {t('Add a detail', 'Acrescente um detalhe')}
            <textarea
              lang="en"
              value={context}
              onChange={(event) => setContext(event.target.value)}
              maxLength={1800}
              rows={2}
              placeholder={t(
                'What happened, or why does it matter?',
                'O que aconteceu ou por que isso importa?',
              )}
            />
          </label>
          {account.ai && (
            <label className="radio-row">
              <input
                type="checkbox"
                checked={useDemo}
                onChange={(event) => setUseDemo(event.target.checked)}
              />
              {t('Use the sample coach', 'Usar o tutor de demonstração')}
            </label>
          )}
          {useDemo || !account.ai ? (
            <p className="muted">
              {t(
                'Demo mode · Uses rules for a few English patterns.',
                'Modo demonstração · Usa regras para algumas estruturas do inglês.',
              )}
            </p>
          ) : (
            <p className="muted">
              {t(
                'AI mode · Sends your sentence and context to the configured tutor provider.',
                'Modo IA · Envia sua frase e seu contexto ao provedor configurado.',
              )}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {t(
                'Feedback is unavailable. Try again or use the sample coach.',
                'O feedback está indisponível. Tente novamente ou use o tutor de demonstração.',
              )}
            </p>
          )}
          <button className="button button-primary" disabled={!draft.trim() || busy}>
            {busy ? t('Checking…', 'Analisando…') : t('Get feedback', 'Receber feedback')}
            <ArrowRight />
          </button>
        </form>
      )}
      {progress.corrections.size > 0 && (
        <section className="history">
          <h2>{t('Writing history', 'Histórico de escrita')}</h2>
          <div className="feature-stack">
            {[...progress.corrections]
              .reverse()
              .slice(0, 10)
              .map(([id, item]) => (
                <a className="feature" href={`#/tutor/${id}`} key={id}>
                  <span className="feature-icon">{item.verified ? <Check /> : <MessageCircle />}</span>
                  <div>
                    <h3 lang="en">{item.feedback.original}</h3>
                    <p>
                      {item.verified
                        ? t('Retry verified', 'Nova tentativa verificada')
                        : t('Feedback saved', 'Feedback salvo')}
                    </p>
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

function Correction({
  id,
  feedback,
  reported,
  onRestart,
}: {
  id: string
  feedback: Feedback
  reported: boolean
  onRestart: () => void
}) {
  const { record, journal, t, account } = useApp()
  const [retry, setRetry] = useState('')
  const [verification, setVerification] = useState<Verification | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const previous = journal.events.filter(
    (event) => event.kind === 'retry' && event.skill === feedback.skill && event.result === 'correct',
  )
  const practice = feedback.source === 'demo' ? demoTransferPrompt(previous.length) : feedback.practice
  const verify = async () => {
    setBusy(true)
    setError(false)
    try {
      if (!feedback.skill) return
      const candidate = normalizeRetry(retry)
      const reused = previous.some(
        (event) => event.kind === 'retry' && normalizeRetry(event.answer ?? '') === candidate,
      )
      if (reused) {
        setVerification({
          passed: false,
          explanation: t(
            'Use a sentence you have not practiced before.',
            'Use uma frase que você ainda não praticou.',
          ),
        })
        return
      }
      let result: Verification
      if (feedback.source === 'demo') result = verifyDemoRetry(feedback, retry)
      else {
        const response = await fetch('/api/tutor/verify', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-seyluno-account': account.user!.id },
          body: JSON.stringify({ feedback, answer: retry.trim() }),
          signal: AbortSignal.timeout(16_000),
        })
        if (!response.ok) throw new Error('Verification unavailable')
        result = verificationSchema.parse(await response.json())
      }
      setVerification(result)
      record(
        makeEvent({
          kind: 'retry',
          correctionId: id,
          skill: feedback.skill,
          result: result.passed ? 'correct' : 'miss',
          answer: retry.trim(),
        }),
      )
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="paper form-stack">
      <div>
        <p className="kicker">
          {feedback.source === 'demo'
            ? t('Demo feedback', 'Feedback de demonstração')
            : t('AI feedback', 'Feedback de IA')}
        </p>
        <h2>{t('Feedback on your sentence', 'Feedback sobre sua frase')}</h2>
      </div>
      <dl className="correction-pair">
        <div>
          <dt>{t('You wrote', 'Você escreveu')}</dt>
          <dd lang="en">{feedback.original}</dd>
        </div>
        {feedback.correction && (
          <div>
            <dt>
              {feedback.category === 'style'
                ? t('Style suggestion', 'Sugestão de estilo')
                : t('Suggested correction', 'Correção sugerida')}
            </dt>
            <dd lang="en">{feedback.correction}</dd>
          </div>
        )}
        {feedback.alternative && (
          <div>
            <dt>{t('Another way to say it', 'Outra forma de dizer')}</dt>
            <dd lang="en">{feedback.alternative}</dd>
          </div>
        )}
      </dl>
      <p lang="en">{feedback.explanation}</p>
      {feedback.skill && practice && (
        <form
          className="retry form-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (retry.trim() && !busy && !verification?.passed) void verify()
          }}
        >
          <h3>{t('Use it in a new sentence', 'Use a estrutura em uma nova frase')}</h3>
          <p lang="en">{practice}</p>
          {feedback.source === 'ai' && !feedback.assessment && (
            <p className="feedback" role="status">
              {t(
                'Request new feedback on this sentence to enable retries.',
                'Solicite um novo feedback sobre esta frase para liberar as tentativas.',
              )}
            </p>
          )}
          <label>
            {t('Your new sentence', 'Sua nova frase')}
            <textarea
              lang="en"
              value={retry}
              onChange={(event) => {
                setRetry(event.target.value)
                setVerification(null)
              }}
              required
              maxLength={1800}
              rows={3}
            />
          </label>
          {verification && (
            <div className={`feedback ${verification.passed ? 'success' : ''}`} role="status">
              <strong>
                {verification.passed
                  ? t('Retry verified', 'Nova tentativa verificada')
                  : t('Try again', 'Tente de novo')}
              </strong>
              <p lang="en">{verification.explanation}</p>
            </div>
          )}
          {error && (
            <p className="error" role="alert">
              {t(
                'Verification is unavailable. Your sentence is still here.',
                'A verificação está indisponível. Sua frase continua aqui.',
              )}
            </p>
          )}
          {verification?.passed ? (
            <LinkButton to="/review">{t('Go to review', 'Ir para revisão')}</LinkButton>
          ) : (
            <button
              className="button button-primary"
              disabled={
                busy ||
                !retry.trim() ||
                (feedback.source === 'ai' && (!account.ai || !feedback.assessment))
              }
            >
              {busy ? t('Checking…', 'Analisando…') : t('Verify retry', 'Verificar nova tentativa')}
              <ArrowRight />
            </button>
          )}
        </form>
      )}
      <div className="actions">
        <button type="button" className="text-link" onClick={onRestart}>
          {t('Write something new', 'Escrever algo novo')}
        </button>
        <button
          type="button"
          className="text-link"
          disabled={reported}
          onClick={() => record(makeEvent({ kind: 'report', correctionId: id }))}
        >
          <Flag />
          {reported
            ? t('Feedback flagged in your history', 'Feedback sinalizado no seu histórico')
            : t('Flag this feedback', 'Sinalizar este feedback')}
        </button>
      </div>
    </section>
  )
}

export function ReviewPage() {
  const { progress, journal, t } = useApp()
  const due = dueSkills(progress)
  const vocabulary = due.filter((id) => id.startsWith('v:')).length
  const now = Date.now()
  const next = [...progress.skills].reduce(
    (soonest, [id, evidence]) =>
      id.startsWith('v:') && evidence.due > now ? Math.min(soonest, evidence.due) : soonest,
    Infinity,
  )
  const upcoming = Number.isFinite(next)
    ? new Intl.DateTimeFormat(journal.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(next)
    : null
  const grammar = [...progress.corrections]
    .reverse()
    .filter(([, item]) => !!item.feedback.skill && due.includes(item.feedback.skill))
  const unique = grammar.filter(
    ([, item], index) =>
      grammar.findIndex(([, other]) => other.feedback.skill === item.feedback.skill) === index,
  )
  const sounds = soundPairs.filter((pair) => due.includes(`a:${pair.id}`))
  return (
    <div className="narrow">
      <PageTitle
        title={t('Spaced review', 'Revisão espaçada')}
        description={t(
          'Bring a word or structure back to mind before you look at the answer.',
          'Traga uma palavra ou estrutura à memória antes de olhar a resposta.',
        )}
      />
      <div className="paper form-stack">
        <h2>{t('Vocabulary', 'Vocabulário')}</h2>
        <p>
          {vocabulary
            ? t(`${vocabulary} words ready for recall.`, `${vocabulary} palavras para recordar.`)
            : upcoming
              ? t(
                  `Next vocabulary review ${upcoming}.`,
                  `Próxima revisão de vocabulário em ${upcoming}.`,
                )
              : t(
                  'Finish a lesson or play GuessWord to start a vocabulary review queue.',
                  'Conclua uma lição ou jogue GuessWord para iniciar sua fila de vocabulário.',
                )}
        </p>
        <LinkButton to={vocabulary ? '/guessword/review' : '/learn'}>
          {vocabulary ? t('Start review', 'Iniciar revisão') : t('Browse lessons', 'Ver lições')}
        </LinkButton>
      </div>
      {unique.length > 0 && (
        <section className="history">
          <h2>{t('Writing to revisit', 'Escrita para revisar')}</h2>
          <div className="feature-stack">
            {unique.map(([id, item]) => (
              <a className="feature" href={`#/tutor/${id}`} key={id}>
                <span className="feature-icon">
                  <MessageCircle />
                </span>
                <div>
                  <h3 lang="en">{item.feedback.original}</h3>
                  <p>{t('Practice the structure again', 'Pratique a estrutura de novo')}</p>
                </div>
                <ArrowRight className="feature-arrow" />
              </a>
            ))}
          </div>
        </section>
      )}
      {sounds.length > 0 && (
        <section className="history">
          <h2>{t('Sounds to revisit', 'Sons para revisar')}</h2>
          <div className="actions">
            {sounds.map((pair) => (
              <LinkButton key={pair.id} to={`/learn/sounds/${pair.id}`} secondary>
                {pair.options.join(' / ')}
              </LinkButton>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
