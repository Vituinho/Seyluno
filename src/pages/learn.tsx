import { ArrowRight, BookOpen, Check, Headphones } from 'lucide-react'
import { useState } from 'react'
import { useApp } from '../app-state'
import { lessons, levels, wordById, type Lesson, type Level } from '../domain/course'
import { makeEvent } from '../domain/learning'
import { AudioButton, Back, CafeFigure, LinkButton, PageTitle } from '../ui'

export function LessonList() {
  const { t, progress } = useApp()
  const [level, setLevel] = useState<Level | ''>('')
  const shown = level ? lessons.filter((lesson) => lesson.level === level) : lessons
  return (
    <>
      <PageTitle
        title={t('English in context', 'Inglês em contexto')}
        description={t(
          'Short stories and listening practice, from a café order to a tricky conversation at work.',
          'Histórias curtas e prática auditiva, do pedido no café a uma conversa difícil no trabalho.',
        )}
      />
      <div className="actions lesson-filters">
        <label>
          {t('Level', 'Nível')}{' '}
          <select value={level} onChange={(event) => setLevel(event.target.value as Level | '')}>
            <option value="">{t('All levels', 'Todos os níveis')}</option>
            {levels.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <LinkButton to="/learn/sounds" secondary>
          {t('Listening lab', 'Laboratório de escuta')}
        </LinkButton>
      </div>
      <div className="feature-stack">
        {shown.map((lesson) => (
          <a className="feature lesson-row" key={lesson.id} href={`#/learn/${lesson.id}`}>
            <span className="level-mark">{lesson.level}</span>
            <div>
              <h2>{t(lesson.title, lesson.titlePt)}</h2>
              <p>{t(lesson.summary, lesson.summaryPt)}</p>
            </div>
            <span className="lesson-meta">
              {lesson.minutes} min
              {progress.completed.has(lesson.id) && <Check aria-label={t('Completed', 'Concluída')} />}
            </span>
            <ArrowRight className="feature-arrow" />
          </a>
        ))}
      </div>
    </>
  )
}

export function LessonPage({ lesson }: { lesson: Lesson }) {
  const { record, t } = useApp()
  const [activity, setActivity] = useState<'reading' | 'listening'>('reading')
  const [answer, setAnswer] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [finished, setFinished] = useState(false)
  const correct = checked && answer === lesson.answer
  const finish = () => {
    record(
      makeEvent({
        kind: 'lesson',
        lesson: lesson.id,
        activity,
        skills: lesson.vocabulary.map((id) => `v:${id}`),
      }),
    )
    setFinished(true)
  }
  return (
    <div className="reading">
      <Back to="/learn">{t('All lessons', 'Todas as lições')}</Back>
      <PageTitle
        label={`${lesson.level} · ${lesson.minutes} min`}
        title={t(lesson.title, lesson.titlePt)}
        description={t(lesson.summary, lesson.summaryPt)}
      />
      {lesson.id === 'corner-cafe' && <CafeFigure />}
      {finished ? (
        <section className="paper result-panel" role="status">
          <span className="feature-icon">
            <Check />
          </span>
          <h2>{t('Lesson complete', 'Lição concluída')}</h2>
          <p>
            {t(
              'The words from this lesson are in your review queue.',
              'As palavras desta lição estão na sua fila de revisão.',
            )}
          </p>
          <div className="actions">
            <LinkButton to="/review">{t('Review vocabulary', 'Revisar vocabulário')}</LinkButton>
            <LinkButton to="/today" secondary>
              {t('Back to today', 'Voltar para hoje')}
            </LinkButton>
          </div>
        </section>
      ) : (
        <>
          <div
            className="segmented"
            role="group"
            aria-label={t('Lesson activity', 'Atividade da lição')}
          >
            {(['reading', 'listening'] as const).map((mode) => (
              <button
                type="button"
                key={mode}
                aria-pressed={mode === activity}
                onClick={() => {
                  if (mode !== activity) {
                    setActivity(mode)
                    setAnswer(null)
                    setChecked(false)
                  }
                }}
              >
                {mode === 'reading' ? <BookOpen /> : <Headphones />}
                {mode === 'reading' ? t('Read', 'Ler') : t('Listen', 'Ouvir')}
              </button>
            ))}
          </div>
          <article className="paper reading-passage">
            {activity === 'reading' ? (
              <div lang="en">
                {lesson.passage.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            ) : (
              <>
                <AudioButton text={lesson.passage.join(' ')} />
                <details className="transcript">
                  <summary>{t('Read transcript', 'Ler transcrição')}</summary>
                  <div lang="en">
                    {lesson.passage.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </details>
              </>
            )}
            <details className="word-notes">
              <summary>{t('Vocabulary notes', 'Notas de vocabulário')}</summary>
              <dl>
                {lesson.vocabulary.map((id) => {
                  const word = wordById.get(id)!
                  return (
                    <div key={id}>
                      <dt lang="en">{word.text}</dt>
                      <dd lang={t('en', 'pt-BR')}>{t(word.definition, word.pt)}</dd>
                    </div>
                  )
                })}
              </dl>
            </details>
          </article>
          <form
            className="paper form-stack"
            onSubmit={(event) => {
              event.preventDefault()
              if (answer !== null) setChecked(true)
            }}
          >
            <fieldset>
              <legend lang="en" className="question">
                {lesson.question}
              </legend>
              {lesson.options.map((option, i) => (
                <label className="radio-row" key={option} lang="en">
                  <input
                    type="radio"
                    name="lesson-answer"
                    checked={answer === i}
                    onChange={() => {
                      setAnswer(i)
                      setChecked(false)
                    }}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
            {checked && (
              <p role="status" className={`feedback ${correct ? 'success' : ''}`}>
                {correct
                  ? t('That’s right.', 'Isso mesmo.')
                  : t('Try another answer.', 'Tente outra resposta.')}{' '}
                {correct && <span lang="en">{lesson.explanation}</span>}
              </p>
            )}
            {correct ? (
              <button className="button button-primary" type="button" onClick={finish}>
                {t('Finish lesson', 'Concluir lição')}
                <ArrowRight />
              </button>
            ) : (
              <button className="button button-primary" disabled={answer === null}>
                {t('Check answer', 'Conferir resposta')}
                <ArrowRight />
              </button>
            )}
          </form>
        </>
      )}
    </div>
  )
}
