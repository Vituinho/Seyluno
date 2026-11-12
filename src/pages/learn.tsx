import { ArrowRight, BookOpen, Check, Headphones } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../app-state'
import { lessons, levels, wordById, type Lesson, type Level } from '../domain/course'
import { dueSkills, makeEvent } from '../domain/learning'
import { lessonPractice } from '../domain/lesson-practice'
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
  const { progress, record, t } = useApp()
  const [activity, setActivity] = useState<'reading' | 'listening'>('reading')
  const [transcript, setTranscript] = useState(false)
  const [playedAudio, setPlayedAudio] = useState(false)
  const [step, setStep] = useState(0)
  const [answer, setAnswer] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [finished, setFinished] = useState(false)
  const checkHeading = useRef<HTMLLegendElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const practice = lessonPractice[lesson.id]
  const check = step === 0 ? lesson : practice
  const correct = checked && answer === check.answer
  const readyForCheck = activity === 'reading' || playedAudio || transcript
  const vocabularyDue = dueSkills(progress).filter((skill) =>
    lesson.vocabulary.some((id) => skill === `v:${id}`),
  ).length
  useEffect(() => {
    if (step) checkHeading.current?.focus()
  }, [step])
  useEffect(() => {
    if (finished) resultHeading.current?.focus()
  }, [finished])
  const finish = () => {
    record(
      makeEvent({
        kind: 'lesson',
        lesson: lesson.id,
        activity,
        ...(activity === 'listening'
          ? { support: transcript ? ('transcript' as const) : ('audio' as const) }
          : {}),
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
        <section className="paper result-panel">
          <span className="feature-icon">
            <Check />
          </span>
          <h2 tabIndex={-1} ref={resultHeading}>
            {t('Lesson complete', 'Lição concluída')}
          </h2>
          <p>
            {vocabularyDue
              ? t(
                  'New words from this lesson are ready to review.',
                  'Palavras novas desta lição estão prontas para revisão.',
                )
              : t(
                  'Your vocabulary from this lesson is up to date.',
                  'A revisão de vocabulário desta lição está em dia.',
                )}
          </p>
          <p className="kicker">{t('Make it your own', 'Use suas próprias palavras')}</p>
          <p>{t(practice.prompt.en, practice.prompt.pt)}</p>
          <details>
            <summary>{t('See an example', 'Ver um exemplo')}</summary>
            <p lang="en">{practice.model}</p>
          </details>
          <div className="actions">
            <LinkButton to={`/tutor/lesson/${lesson.id}`}>
              {t('Write my own answer', 'Escrever minha resposta')}
            </LinkButton>
            <LinkButton to="/review" secondary>
              {t('Review vocabulary', 'Revisar vocabulário')}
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
                    setPlayedAudio(false)
                    setTranscript(false)
                    setStep(0)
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
                <AudioButton text={lesson.passage.join(' ')} onPlayback={() => setPlayedAudio(true)} />
                <details
                  className="transcript"
                  onToggle={(event) => {
                    if (event.currentTarget.open) setTranscript(true)
                  }}
                >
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
          {!readyForCheck ? (
            <p className="muted">
              {t(
                'Play the audio or open the transcript to begin the checks.',
                'Ouça o áudio ou abra a transcrição para começar as perguntas.',
              )}
            </p>
          ) : (
            <form
              className="paper form-stack"
              onSubmit={(event) => {
                event.preventDefault()
                if (answer !== null) setChecked(true)
              }}
            >
              <fieldset>
                <legend lang="en" className="question" tabIndex={-1} ref={checkHeading}>
                  <span lang={t('en', 'pt-BR')} className="kicker">
                    {step === 0
                      ? t('1 of 2 · Understand', '1 de 2 · Compreenda')
                      : t('2 of 2 · Use it', '2 de 2 · Use a expressão')}
                  </span>
                  {check.question}
                </legend>
                {check.options.map((option, i) => (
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
                  {correct && <span lang="en">{check.explanation}</span>}
                </p>
              )}
              {correct ? (
                <button
                  className="button button-primary"
                  type="button"
                  onClick={() => {
                    if (step === 1) {
                      finish()
                      return
                    }
                    setStep(1)
                    setAnswer(null)
                    setChecked(false)
                  }}
                >
                  {step === 1
                    ? t('Finish lesson', 'Concluir lição')
                    : t('Next check', 'Próxima pergunta')}
                  <ArrowRight />
                </button>
              ) : (
                <button className="button button-primary" disabled={answer === null}>
                  {t('Check answer', 'Conferir resposta')}
                  <ArrowRight />
                </button>
              )}
            </form>
          )}
        </>
      )}
    </div>
  )
}
