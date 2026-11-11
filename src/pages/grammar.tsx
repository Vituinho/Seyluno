import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { navigate, useApp } from '../app-state'
import { makeEvent } from '../domain/learning'
import { demoFeedback } from '../domain/tutor'
import { Back, PageTitle } from '../ui'

const wrong = 'I work from home since 2022.'
const right = 'I’ve worked from home since 2022.'

export function GrammarPage() {
  const { record, progress, t } = useApp()
  const [choice, setChoice] = useState<string | null>(null)
  const [checked, setChecked] = useState(false)
  const correct = checked && choice === right
  const existing = [...progress.corrections]
    .reverse()
    .find(([, item]) => item.feedback.skill === 'g:continuing-state')
  const practice = () => {
    if (existing) {
      navigate(`/tutor/${existing[0]}`)
      return
    }
    const event = makeEvent({
      kind: 'feedback',
      feedback: demoFeedback(wrong, 'I still work from home now.'),
    })
    record(event)
    navigate(`/tutor/${event.id}`)
  }
  return (
    <div className="narrow">
      <Back to="/tutor">{t('Writing coach', 'Treino de escrita')}</Back>
      <PageTitle
        title={t('From then to now', 'Do passado até agora')}
        description={t(
          'Use the present perfect to describe something that began earlier and still holds today.',
          'Use o present perfect para descrever algo que começou antes e ainda continua.',
        )}
      />
      <form
        className="paper form-stack"
        onSubmit={(event) => {
          event.preventDefault()
          if (choice) setChecked(true)
        }}
      >
        <p>
          {t(
            'When something started in the past and is still true, use “have” or “has” with the past participle. “Since” names the starting point. “For” names the duration.',
            'Quando algo começou no passado e ainda é verdade, use “have” ou “has” com o particípio passado. “Since” indica o ponto de partida. “For” indica a duração.',
          )}
        </p>
        <fieldset>
          <legend>
            {t(
              'How would you say that you still work from home?',
              'Como você diria que ainda trabalha de casa?',
            )}
          </legend>
          {[wrong, right, 'I’ve worked from home for 2022.'].map((sentence) => (
            <label className="radio-row" key={sentence} lang="en">
              <input
                type="radio"
                name="grammar-answer"
                checked={choice === sentence}
                onChange={() => {
                  setChoice(sentence)
                  setChecked(false)
                }}
              />
              {sentence}
            </label>
          ))}
        </fieldset>
        {checked && (
          <p role="status" className={`feedback ${correct ? 'success' : ''}`}>
            {correct
              ? t(
                  'Yes. The job arrangement began in 2022 and continues now.',
                  'Isso. O trabalho remoto começou em 2022 e ainda continua.',
                )
              : t(
                  'Look for the present perfect and a starting point with “since”.',
                  'Procure o present perfect e um ponto de partida com “since”.',
                )}
          </p>
        )}
        {correct ? (
          <button type="button" className="button button-primary" onClick={practice}>
            {t('Use it in a new sentence', 'Use a estrutura em uma nova frase')}
            <ArrowRight />
          </button>
        ) : (
          <button className="button button-primary" disabled={!choice}>
            {t('Check answer', 'Conferir resposta')}
            <ArrowRight />
          </button>
        )}
      </form>
    </div>
  )
}
