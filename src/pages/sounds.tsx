import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app-state'
import { soundPairs } from '../domain/course'
import { makeEvent } from '../domain/learning'
import { AudioButton, Back, PageTitle } from '../ui'

const shadowing = [
  [
    'Could I have a flat white, please?',
    'Give “flat white” a little more emphasis. Let “could I have a” flow together.',
    'Dê um pouco mais de ênfase a “flat white”. Deixe “could I have a” fluir junto.',
  ],
  [
    'Does this train stop at Brighton?',
    'Keep “does this” light and give “train” and “Brighton” more weight.',
    'Diga “does this” de leve e dê mais peso a “train” e “Brighton”.',
  ],
  [
    'Can I check one detail?',
    'Notice how “detail” has two syllables. Listen to where your browser voice places the stress.',
    'Note que “detail” tem duas sílabas. Ouça onde a voz do navegador coloca a ênfase.',
  ],
] as const

export function SoundsPage({ pairId }: { pairId?: string }) {
  const { t } = useApp()
  const start = Math.max(
    0,
    soundPairs.findIndex((pair) => pair.id === pairId),
  )
  const [index, setIndex] = useState(start)
  const [attempt, setAttempt] = useState(0)
  const [line, setLine] = useState(0)
  const [text, hint, hintPt] = shadowing[line]
  return (
    <div className="narrow">
      <Back to="/learn">{t('All lessons', 'Todas as lições')}</Back>
      <PageTitle
        title={t('Listen closely', 'Ouça com atenção')}
        description={t(
          'Train your ear on similar words, then try saying a line along with the browser voice.',
          'Treine seu ouvido com palavras parecidas e depois fale uma frase junto com a voz do navegador.',
        )}
      />
      <SoundQuestion
        key={`${index}:${attempt}`}
        index={index}
        onNext={() => {
          setIndex((index + 1) % soundPairs.length)
          setAttempt(attempt + 1)
        }}
      />
      <section className="paper form-stack settings-section">
        <h2>{t('Say it along with the audio', 'Fale junto com o áudio')}</h2>
        <p className="round-prompt" lang="en">
          {text}
        </p>
        <p>{t(hint, hintPt)}</p>
        <AudioButton text={text} />
        <p className="muted">
          {t(
            'This exercise uses browser audio. Your voice is never recorded or graded.',
            'Este exercício usa o áudio do navegador. Sua voz não é gravada nem avaliada.',
          )}
        </p>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setLine((line + 1) % shadowing.length)}
        >
          {t('Try another line', 'Tentar outra frase')}
          <ArrowRight />
        </button>
      </section>
    </div>
  )
}

function SoundQuestion({ index, onNext }: { index: number; onNext: () => void }) {
  const { record, t } = useApp()
  const pair = soundPairs[index]
  const [target] = useState(() => pair.options[Math.floor(Math.random() * pair.options.length)])
  const [answer, setAnswer] = useState<string | null>(null)
  const submit = (choice: string) => {
    if (answer !== null) return
    setAnswer(choice)
    record(
      makeEvent({
        kind: 'sound',
        skill: `a:${pair.id}`,
        result: choice === target ? 'correct' : 'miss',
      }),
    )
  }
  return (
    <section className="paper form-stack">
      <h2>{t('Which word did you hear?', 'Qual palavra você ouviu?')}</h2>
      <AudioButton
        text={pair.id === 'live-leave' ? `I ${target} here.` : target}
        label={
          pair.id === 'live-leave' ? t('Play sentence', 'Ouvir frase') : t('Play word', 'Ouvir palavra')
        }
      />
      <div className="actions">
        {pair.options.map((option) => (
          <button
            key={option}
            type="button"
            className="button button-secondary"
            lang="en"
            disabled={answer !== null}
            onClick={() => submit(option)}
          >
            {option}
          </button>
        ))}
      </div>
      {answer !== null && (
        <>
          <p role="status" className={`feedback ${answer === target ? 'success' : ''}`}>
            <strong lang="en">{target}</strong> · {t(pair.note, pair.notePt)}
          </p>
          <button type="button" className="button button-primary" onClick={onNext}>
            {t('Next sound pair', 'Próximo par de sons')}
            <ArrowRight />
          </button>
        </>
      )}
    </section>
  )
}
