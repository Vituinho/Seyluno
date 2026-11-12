import { ArrowRight, Copy, Swords } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../app-state'
import type { BattleView } from '../domain/battle'
import { levels, type Level } from '../domain/course'
import { Back, LinkButton, PageTitle } from '../ui'

async function post<T>(path: string, accountId: string, body: object): Promise<T> {
  const response = await fetch(`/api/battles${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-seyluno-account': accountId },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Error('Room request failed')
  return response.json() as Promise<T>
}

export function BattlesPage() {
  const { account, journal, t } = useApp()
  const [code, setCode] = useState('')
  const [room, setRoom] = useState('')
  const [level, setLevel] = useState<Level>(journal.profile?.level ?? 'A2')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const start = async (join: boolean) => {
    if (!account.user) return
    setError(false)
    setBusy(true)
    try {
      setRoom(
        (await post<{ code: string }>(join ? '/join' : '', account.user.id, join ? { code } : { level }))
          .code,
      )
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <Back to="/guessword">{t('All games', 'Todos os jogos')}</Back>
      <PageTitle
        title={t('Word Battles', 'Batalha de palavras')}
        description={t(
          'Share a private room and solve the same three words against the clock.',
          'Compartilhe uma sala privada e resolva as mesmas três palavras contra o relógio.',
        )}
      />
      {room && account.user ? (
        <Room key={room} code={room} accountId={account.user.id} onLeave={() => setRoom('')} />
      ) : !account.user ? (
        <div className="paper form-stack">
          <p>
            {t(
              'Sign in to create or join a private room.',
              'Entre para criar ou participar de uma sala privada.',
            )}
          </p>
          <LinkButton to="/account">{t('Sign in', 'Entrar')}</LinkButton>
        </div>
      ) : (
        <div className="paper form-stack">
          <form
            className="form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!busy) void start(false)
            }}
          >
            <label>
              {t('Room difficulty', 'Dificuldade da sala')}
              <select value={level} onChange={(event) => setLevel(event.target.value as Level)}>
                {levels.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <button className="button button-primary" disabled={busy}>
              <Swords />
              {t('Create private room', 'Criar sala privada')}
            </button>
          </form>
          <form
            className="retry form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (!busy) void start(true)
            }}
          >
            <label>
              {t('Room code', 'Código da sala')}
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                maxLength={16}
                minLength={16}
                autoCapitalize="characters"
                autoComplete="off"
                required
              />
            </label>
            <button className="button button-secondary" disabled={busy}>
              {t('Join room', 'Entrar na sala')}
              <ArrowRight />
            </button>
          </form>
          {error && (
            <p className="error" role="alert">
              {t(
                'Could not open that room. Check the code and try again.',
                'Não foi possível abrir a sala. Confira o código e tente novamente.',
              )}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Room({ code, accountId, onLeave }: { code: string; accountId: string; onLeave: () => void }) {
  const { t } = useApp()
  const [view, setView] = useState<BattleView | null>(null)
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [closed, setClosed] = useState(false)
  const requestId = useRef(0)
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const id = ++requestId.current
      const timeout = AbortSignal.timeout(6000)
      try {
        const response = await fetch(`/api/battles/${code}`, {
          cache: 'no-store',
          headers: { 'x-seyluno-account': accountId },
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        })
        if ([401, 404, 409].includes(response.status)) {
          if (id === requestId.current && !signal?.aborted) {
            setView(null)
            setClosed(true)
            setError(true)
          }
          return
        }
        if (!response.ok) throw new Error('Room unavailable')
        const next = (await response.json()) as BattleView
        if (id !== requestId.current || signal?.aborted) return
        setView(next)
        setError(false)
      } catch {
        if (id === requestId.current && !signal?.aborted) setError(true)
      }
    },
    [code, accountId],
  )
  useEffect(() => {
    if (closed || view?.phase === 'finished') return
    const controller = new AbortController()
    let poll: number | undefined
    const tick = async () => {
      await load(controller.signal)
      if (!controller.signal.aborted)
        poll = window.setTimeout(() => {
          void tick()
        }, 2000)
    }
    void tick()
    return () => {
      controller.abort()
      window.clearTimeout(poll)
    }
  }, [load, view?.phase, closed])
  const start = async () => {
    setBusy(true)
    try {
      await post(`/${code}/start`, accountId, {})
      await load()
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="paper form-stack">
      <div>
        <p className="kicker">{t('Private room code', 'Código da sala privada')}</p>
        <p className="battle-code">{code}</p>
      </div>
      {view?.phase === 'waiting' && (
        <>
          <p>
            {view.scores.length < 2
              ? t('Waiting for your friend to join.', 'Aguardando seu amigo entrar.')
              : t('Both players are here.', 'Os dois jogadores estão aqui.')}
          </p>
          <div className="actions">
            <button className="button button-secondary" onClick={() => void copy()}>
              <Copy />
              {copied ? t('Copied', 'Copiado') : t('Copy code', 'Copiar código')}
            </button>
            {view.host && (
              <button
                className="button button-primary"
                disabled={view.scores.length < 2 || busy}
                onClick={() => void start()}
              >
                {t('Start battle', 'Iniciar batalha')}
                <ArrowRight />
              </button>
            )}
          </div>
        </>
      )}
      {view?.phase === 'countdown' && (
        <p role="status">
          {t('Get ready', 'Prepare-se')} · {Math.ceil(view.remaining / 1000)}s
        </p>
      )}
      {view?.phase === 'playing' && (
        <BattleQuestion key={view.round} view={view} accountId={accountId} refresh={load} />
      )}
      {view?.phase === 'finished' && <h2>{t('Battle complete', 'Batalha concluída')}</h2>}
      {view && (
        <ol className="battle-scores">
          {view.scores.map((score) => (
            <li key={String(score.self)}>
              {score.name}
              {score.self && t(' (you)', ' (você)')} · {score.points}
            </li>
          ))}
        </ol>
      )}
      {!view && !error && <p role="status">{t('Loading room…', 'Carregando sala…')}</p>}
      {error && (
        <p className="error" role="status">
          {t(
            'Room unavailable. Check your connection or return to the lobby.',
            'Sala indisponível. Confira sua conexão ou volte ao início.',
          )}
        </p>
      )}
      <button className="text-link" onClick={onLeave}>
        {t('Leave room view', 'Sair da sala')}
      </button>
    </div>
  )
}

function BattleQuestion({
  view,
  accountId,
  refresh,
}: {
  view: BattleView
  accountId: string
  refresh: () => Promise<void>
}) {
  const { t } = useApp()
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<{ correct: boolean; points: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const submit = async () => {
    setBusy(true)
    setError(false)
    try {
      setResult(await post(`/${view.code}/attempt`, accountId, { round: view.round, answer }))
      await refresh()
    } catch {
      setError(true)
      await refresh()
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="form-stack retry"
      onSubmit={(event) => {
        event.preventDefault()
        if (answer.trim() && !busy && !view.submitted) void submit()
      }}
    >
      <p className="kicker">
        {t('Word', 'Palavra')} {view.round + 1} / 3 · {Math.ceil(view.remaining / 1000)}s
      </p>
      <p className="round-prompt" lang="en">
        {view.question}
      </p>
      {view.submitted || result ? (
        <p role="status">
          {result
            ? result.correct
              ? t(`Correct · +${result.points}`, `Correto · +${result.points}`)
              : t('Answer recorded · 0 points', 'Resposta registrada · 0 pontos')
            : t('Answer recorded', 'Resposta registrada')}
          . {t('Wait for the next word.', 'Aguarde a próxima palavra.')}
        </p>
      ) : (
        <>
          <label>
            {t('Your answer', 'Sua resposta')}
            <input
              required
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button className="button button-primary" disabled={busy || !answer.trim()}>
            {t('Submit answer', 'Enviar resposta')}
            <ArrowRight />
          </button>
        </>
      )}
      {error && (
        <p className="error" role="status">
          {t(
            'The round may have ended. Waiting for the room to update.',
            'A rodada pode ter terminado. Aguardando atualização da sala.',
          )}
        </p>
      )}
    </form>
  )
}
