import {
  ArrowRight,
  Check,
  Clock3,
  Headphones,
  Keyboard,
  Layers3,
  Lightbulb,
  Repeat2,
  Shuffle,
  Swords,
  TextCursorInput,
} from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useApp } from '../app-state'
import { levels, wordById, words, type Level, type Word } from '../domain/course'
import {
  answerMatches,
  buildTiles,
  gameScore,
  graphemes,
  practiceOrder,
  typingWpm,
} from '../domain/guessword'
import { defaultProfile, dueSkills, localDateKey, makeEvent, type Source } from '../domain/learning'
import { AudioButton, Back, LinkButton, PageTitle } from '../ui'

const modes = [
  {
    id: 'classic',
    en: 'Classic Guess',
    pt: 'Modo clássico',
    body: 'Build the word from letter tiles.',
    bodyPt: 'Monte a palavra com as peças.',
    icon: Layers3,
  },
  {
    id: 'typing',
    en: 'Typing Rush',
    pt: 'Digitação rápida',
    body: 'Type each word and build a combo.',
    bodyPt: 'Digite cada palavra e faça um combo.',
    icon: Keyboard,
  },
  {
    id: 'context',
    en: 'Context Challenge',
    pt: 'Desafio de contexto',
    body: 'Fill in the missing word.',
    bodyPt: 'Preencha a palavra que falta.',
    icon: TextCursorInput,
  },
  {
    id: 'listening',
    en: 'Listening Guess',
    pt: 'Desafio auditivo',
    body: 'Listen to a word and type what you hear.',
    bodyPt: 'Ouça uma palavra e digite o que entendeu.',
    icon: Headphones,
  },
  {
    id: 'review',
    en: 'Personal Review',
    pt: 'Revisão pessoal',
    body: 'Recall the words from your practice.',
    bodyPt: 'Recorde as palavras que você já praticou.',
    icon: Repeat2,
  },
  {
    id: 'daily',
    en: 'Daily Challenge',
    pt: 'Desafio diário',
    body: 'One word to come back for each day.',
    bodyPt: 'Uma palavra nova a cada dia.',
    icon: Clock3,
  },
] as const
const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('')

export function GuessWordLobby() {
  const { progress, t } = useApp()
  useEffect(() => {
    document.title = 'GuessWord · Seyluno'
  }, [])
  return (
    <>
      <section className="game-banner">
        <div>
          <p className="kicker">{t('Vocabulary games', 'Jogos de vocabulário')}</p>
          <h1>GuessWord</h1>
          <p>
            {t(
              'Find the right word, follow the clues, and give your memory something to hold on to.',
              'Encontre a palavra certa, siga as pistas e ajude sua memória a fixar o que aprendeu.',
            )}
          </p>
          <LinkButton to="/guessword/classic">
            {t('Play Classic Guess', 'Jogar modo clássico')}
          </LinkButton>
        </div>
        <div className="banner-tiles" aria-hidden="true">
          <span>W</span>
          <span>O</span>
          <span>R</span>
          <span>D</span>
        </div>
      </section>
      <h2 className="section-title">{t('Choose a game', 'Escolha um jogo')}</h2>
      <div className="mode-grid">
        {modes.map(({ id, en, pt, body, bodyPt, icon: Icon }) => (
          <a className="feature" key={id} href={`#/guessword/${id}`}>
            <span className="feature-icon">
              <Icon />
            </span>
            <div>
              <h2>{t(en, pt)}</h2>
              <p>{t(body, bodyPt)}</p>
            </div>
            <ArrowRight className="feature-arrow" />
          </a>
        ))}
        <a className="feature" href="#/battles">
          <span className="feature-icon">
            <Swords />
          </span>
          <div>
            <h2>{t('Word Battles', 'Batalha de palavras')}</h2>
            <p>
              {t('Play in a private room with a friend.', 'Jogue em uma sala privada com um amigo.')}
            </p>
          </div>
          <ArrowRight className="feature-arrow" />
        </a>
      </div>
      {progress.rounds > 0 && (
        <a className="text-link game-history" href="#/progress">
          {t('View game history', 'Ver histórico de jogos')}
          <ArrowRight />
        </a>
      )}
    </>
  )
}

export function GamePage({ mode }: { mode: Source }) {
  const { journal, progress, t } = useApp()
  const [level, setLevel] = useState((journal.profile ?? defaultProfile).level)
  const [timer, setTimer] = useState(false)
  const [clues, setClues] = useState(true)
  const [session, setSession] = useState<Word[] | null>(null)
  const due = dueSkills(progress)
  const reviewWords = due
    .filter((skill) => skill.startsWith('v:'))
    .flatMap((skill) => {
      const word = wordById.get(skill.slice(2))
      return word ? [word] : []
    })
  const pool = words.filter((word) => word.level === level)
  const date = localDateKey(Date.now())
  const dayNumber = Math.floor(Date.parse(date) / 86_400_000)
  const dailyWord = pool[dayNumber % pool.length]
  const completedDaily =
    mode === 'daily' &&
    journal.events.some(
      (event) =>
        event.kind === 'word' &&
        event.source === 'daily' &&
        event.skill === `v:${dailyWord.id}` &&
        event.result !== 'miss' &&
        localDateKey(event.at) === date,
    )
  const start = () => {
    if (mode === 'review') {
      setSession(reviewWords.slice(0, 10))
      return
    }
    if (mode === 'daily') {
      if (!completedDaily) setSession([dailyWord])
      return
    }
    const recent = journal.events.flatMap((event) =>
      event.kind === 'word' ? [event.skill.slice(2)] : [],
    )
    const targets = new Set(
      mode === 'typing'
        ? []
        : due.filter((skill) => skill.startsWith('v:')).map((skill) => skill.slice(2)),
    )
    setSession(practiceOrder(pool, recent, targets, mode === 'typing' ? 6 : 5))
  }
  const details = modes.find((item) => item.id === mode)!
  return (
    <div className={`narrow ${session ? 'playing-game' : ''}`}>
      <Back to="/guessword">{t('All games', 'Todos os jogos')}</Back>
      <PageTitle title={t(details.en, details.pt)} description={t(details.body, details.bodyPt)} />
      {session ? (
        <GameSession
          mode={mode}
          words={session}
          timer={timer}
          clues={clues}
          onRestart={() => setSession(null)}
        />
      ) : (
        <div className="paper form-stack">
          {mode === 'review' ? (
            <p>
              {reviewWords.length
                ? t(
                    `${reviewWords.length} words ready for recall.`,
                    `${reviewWords.length} palavras prontas para revisão.`,
                  )
                : t(
                    'Your vocabulary queue is clear. Learn a few words in a lesson, then come back.',
                    'Sua fila está em dia. Aprenda algumas palavras em uma lição e volte depois.',
                  )}
            </p>
          ) : (
            <label>
              {t('Difficulty', 'Dificuldade')}
              <select value={level} onChange={(event) => setLevel(event.target.value as Level)}>
                {levels.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          )}
          {mode !== 'review' && mode !== 'daily' && (
            <label className="radio-row">
              <input
                type="checkbox"
                checked={timer}
                onChange={(event) => setTimer(event.target.checked)}
              />
              {t('30-second timer per word', '30 segundos por palavra')}
            </label>
          )}
          {mode === 'classic' && (
            <label className="radio-row">
              <input
                type="checkbox"
                checked={clues}
                onChange={(event) => setClues(event.target.checked)}
              />
              {t('Show a sentence clue', 'Mostrar uma frase como pista')}
            </label>
          )}
          {mode === 'listening' && (
            <p className="muted">
              {t('Uses your device’s text-to-speech voice.', 'Usa a voz de leitura do seu dispositivo.')}
            </p>
          )}
          {completedDaily ? (
            <p className="feedback success" role="status">
              {t(
                'You solved today’s word at this level.',
                'Você acertou a palavra de hoje neste nível.',
              )}
            </p>
          ) : mode === 'review' && !reviewWords.length ? (
            <LinkButton to="/learn">{t('Browse lessons', 'Ver lições')}</LinkButton>
          ) : (
            <button className="button button-primary" onClick={start}>
              {mode === 'review'
                ? t('Start review', 'Iniciar revisão')
                : t('Start game', 'Começar jogo')}
              <ArrowRight />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

interface RoundResult {
  correct: boolean
  points: number
  elapsed: number
  chars: number
  outcome: 'answer' | 'skip' | 'timeout'
}

function GameSession({
  words: rounds,
  mode,
  timer,
  clues,
  onRestart,
}: {
  words: Word[]
  mode: Source
  timer: boolean
  clues: boolean
  onRestart: () => void
}) {
  const { t, record } = useApp()
  const [results, setResults] = useState<RoundResult[]>([])
  const [index, setIndex] = useState(0)
  const score = results.reduce((sum, result) => sum + result.points, 0)
  const accuracy = results.length
    ? Math.round((results.filter((result) => result.correct).length / results.length) * 100)
    : 0
  const wpm = typingWpm(
    results.reduce((sum, result) => sum + result.chars, 0),
    results.reduce((sum, result) => sum + result.elapsed, 0),
  )
  let combo = 0
  for (const result of [...results].reverse()) {
    if (!result.correct) break
    combo += 1
  }
  if (index === rounds.length)
    return (
      <div className="paper result-panel" role="status">
        <span className="feature-icon">
          <Check />
        </span>
        <h2>{t('Round complete', 'Rodada concluída')}</h2>
        <p>
          {score} XP · {accuracy}% {t('word accuracy', 'de acertos')}
          {mode === 'typing' && wpm !== null ? ` · ${wpm} WPM` : ''}
        </p>
        <div className="actions">
          <button className="button button-primary" onClick={onRestart}>
            {t('Play again', 'Jogar de novo')}
            <ArrowRight />
          </button>
          <LinkButton to="/guessword" secondary>
            {t('All games', 'Todos os jogos')}
          </LinkButton>
        </div>
      </div>
    )

  const word = rounds[index]
  return (
    <>
      <div className="round-bar" aria-label={t('Round progress', 'Progresso da rodada')}>
        <span>
          {t('Word', 'Palavra')} {index + 1} / {rounds.length}
        </span>
        <span>{score} XP</span>
        {mode === 'typing' && (
          <span>
            {combo} {t('combo', 'em sequência')} · {accuracy}%
          </span>
        )}
      </div>
      <WordRound
        key={`${index}-${word.id}`}
        word={word}
        mode={mode}
        timer={timer}
        clues={clues}
        combo={combo}
        onComplete={(result, hinted) => {
          setResults((previous) => [...previous, result])
          let evidence: 'miss' | 'assisted' | 'correct' = 'miss'
          if (result.correct) evidence = hinted || mode === 'typing' ? 'assisted' : 'correct'
          record(
            makeEvent({
              kind: 'word',
              skill: `v:${word.id}`,
              source: mode,
              points: result.points,
              result: evidence,
            }),
          )
        }}
        onNext={() => setIndex(index + 1)}
      />
    </>
  )
}

function WordRound({
  word,
  mode,
  timer,
  clues,
  combo,
  onComplete,
  onNext,
}: {
  word: Word
  mode: Source
  timer: boolean
  clues: boolean
  combo: number
  onComplete: (result: RoundResult, hinted: boolean) => void
  onNext: () => void
}) {
  const { t } = useApp()
  const [tiles, setTiles] = useState(() => buildTiles(word.text, 'en', alphabet))
  const [selected, setSelected] = useState<number[]>([])
  const [typed, setTyped] = useState('')
  const [hinted, setHinted] = useState(false)
  const [playedAudio, setPlayedAudio] = useState(false)
  const [result, setResult] = useState<RoundResult | null>(null)
  const [remaining, setRemaining] = useState(30)
  const startedAt = useRef(Date.now())
  const submitted = useRef(false)
  const nextButton = useRef<HTMLButtonElement>(null)
  const roundForm = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const classic = mode === 'classic' || mode === 'daily'
  const length = graphemes(word.text, 'en').length
  const answer = classic ? selected.map((index) => tiles[index]).join('') : typed
  const ready = classic
    ? selected.length === length
    : !!answer.trim() && (mode !== 'listening' || playedAudio || hinted)
  const complete = (outcome: RoundResult['outcome'] = 'answer') => {
    if (submitted.current) return
    submitted.current = true
    const elapsed = Date.now() - startedAt.current
    const correct = outcome === 'answer' && answerMatches(answer, word.text, 'en')
    const round = {
      correct,
      elapsed,
      outcome,
      chars: correct ? length : 0,
      points: gameScore(
        word.level,
        correct,
        hinted,
        timer || mode === 'typing' ? elapsed / 1000 : Infinity,
        combo,
      ),
    }
    setResult(round)
    onComplete(round, hinted)
  }
  const onTimeout = useEffectEvent(() => complete('timeout'))
  useEffect(() => {
    if (!timer || result) return
    const tick = () =>
      setRemaining(Math.max(0, 30 - Math.floor((Date.now() - startedAt.current) / 1000)))
    const interval = window.setInterval(tick, 200)
    return () => window.clearInterval(interval)
  }, [timer, result])
  useEffect(() => {
    if (timer && remaining === 0 && !result) onTimeout()
  }, [timer, remaining, result])
  useEffect(() => {
    if (result) nextButton.current?.focus()
    else (input.current ?? roundForm.current)?.focus({ preventScroll: true })
  }, [result])

  return (
    <form
      className="paper game-round form-stack"
      ref={roundForm}
      tabIndex={-1}
      aria-label={t('Current word', 'Palavra atual')}
      onSubmit={(event) => {
        event.preventDefault()
        if (ready && !composing.current)
          complete(timer && Date.now() - startedAt.current >= 30_000 ? 'timeout' : 'answer')
      }}
      onKeyDown={(event) => {
        if (
          !classic ||
          result ||
          event.nativeEvent.isComposing ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        )
          return
        if (
          event.key === 'Enter' &&
          ready &&
          (event.target === event.currentTarget ||
            (event.target as HTMLElement).classList.contains('tile'))
        ) {
          event.preventDefault()
          complete(timer && Date.now() - startedAt.current >= 30_000 ? 'timeout' : 'answer')
          return
        }
        if (event.key === 'Backspace') {
          event.preventDefault()
          setSelected(selected.slice(0, -1))
          return
        }
        const tile = tiles.findIndex(
          (letter, i) => !selected.includes(i) && answerMatches(event.key, letter, 'en'),
        )
        if (tile !== -1 && selected.length < length) {
          event.preventDefault()
          setSelected([...selected, tile])
        }
      }}
    >
      {timer && (
        <p className="timer" aria-label={t('Seconds remaining', 'Segundos restantes')}>
          {remaining}s
        </p>
      )}
      {mode === 'listening' ? (
        <>
          <AudioButton
            text={word.text}
            label={t('Play word', 'Ouvir palavra')}
            onPlayback={() => setPlayedAudio(true)}
          />
          {hinted ? (
            <p className="round-prompt" lang="en">
              {word.definition}
            </p>
          ) : (
            !result && (
              <button type="button" className="text-link" onClick={() => setHinted(true)}>
                {t('Use a text clue', 'Usar uma pista escrita')}
              </button>
            )
          )}
        </>
      ) : (
        <>
          <p className="round-prompt" lang="en">
            {mode === 'context' ? word.example : mode === 'typing' ? word.text : word.definition}
          </p>
          {((mode === 'classic' && clues) || mode === 'review') && (
            <p className="example" lang="en">
              {word.example}
            </p>
          )}
          {mode === 'context' &&
            (hinted ? (
              <p className="example" lang="en">
                {word.definition}
              </p>
            ) : (
              !result && (
                <button className="text-link" type="button" onClick={() => setHinted(true)}>
                  {t('Use a definition clue', 'Usar a definição como pista')}
                </button>
              )
            ))}
        </>
      )}
      {classic ? (
        <>
          <div className="answer-slots" aria-hidden="true">
            {Array.from({ length }, (_, i) => (
              <span className="slot" key={i}>
                {selected[i] === undefined ? '' : tiles[selected[i]]}
              </span>
            ))}
          </div>
          <span className="sr-only" aria-live="polite">
            {t('Selected letters', 'Letras selecionadas')}{' '}
            {selected.map((index) => tiles[index]).join(' ')}
          </span>
          <div className="tile-bank" role="group" aria-label={t('Letter tiles', 'Peças de letras')}>
            {tiles.map((tile, i) => (
              <button
                key={i}
                type="button"
                className="tile"
                aria-label={tile}
                aria-disabled={selected.includes(i) || selected.length === length || !!result}
                tabIndex={result ? -1 : undefined}
                onClick={() => {
                  if (!selected.includes(i) && selected.length < length && !result)
                    setSelected([...selected, i])
                }}
              >
                {tile}
              </button>
            ))}
          </div>
          {!result && (
            <>
              <p className="key-hint muted">
                {t(
                  'Select tiles or type. Backspace removes a letter.',
                  'Selecione peças ou digite. Backspace apaga uma letra.',
                )}
              </p>
              <div className="round-tools">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setTiles(buildTiles(word.text, 'en', alphabet))
                    setSelected([])
                  }}
                >
                  <Shuffle />
                  {t('Shuffle', 'Embaralhar')}
                </button>
                <button
                  type="button"
                  className="text-link"
                  disabled={!selected.length}
                  onClick={() => setSelected(selected.slice(0, -1))}
                >
                  {t('Undo letter', 'Apagar letra')}
                </button>
                {clues && !hinted && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setHinted(true)
                      setSelected([tiles.indexOf(graphemes(word.text, 'en')[0])])
                    }}
                  >
                    <Lightbulb />
                    {t('First letter', 'Primeira letra')}
                  </button>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <label>
          {t('Your answer', 'Sua resposta')}
          <input
            ref={input}
            lang="en"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            value={typed}
            readOnly={!!result}
            onCompositionStart={() => {
              composing.current = true
            }}
            onCompositionEnd={() => {
              composing.current = false
            }}
            onChange={(event) => setTyped(event.target.value)}
          />
        </label>
      )}
      {result ? (
        <>
          <div className={`feedback ${result.correct ? 'success' : ''}`} role="status">
            <strong>
              {result.correct
                ? t('Correct answer', 'Resposta correta')
                : result.outcome === 'timeout'
                  ? t('Time is up', 'O tempo acabou')
                  : result.outcome === 'skip'
                    ? t('Word skipped', 'Palavra pulada')
                    : t('Keep this word for later', 'Guarde esta palavra para depois')}
            </strong>
            <p lang="en">
              {word.text} · {word.definition}
            </p>
          </div>
          <button className="button button-primary" ref={nextButton} type="button" onClick={onNext}>
            {t('Continue', 'Continuar')}
            <ArrowRight />
          </button>
        </>
      ) : (
        <div className="actions">
          <button className="button button-primary" disabled={!ready}>
            {t('Check answer', 'Conferir resposta')}
            <ArrowRight />
          </button>
          <button type="button" className="text-link" onClick={() => complete('skip')}>
            {t('Skip word', 'Pular palavra')}
          </button>
        </div>
      )}
    </form>
  )
}
