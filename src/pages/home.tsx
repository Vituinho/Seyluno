import { ArrowRight, BookOpen, Check, Coffee, Layers3, MessageCircle, Repeat2 } from 'lucide-react'
import { useState } from 'react'
import { navigate, useApp } from '../app-state'
import { levels, recommendedLesson, type Level, type Topic } from '../domain/course'
import { defaultProfile, dueSkills, streak, type Profile } from '../domain/learning'
import { Brand, CafeFigure, LinkButton, LocaleControl, PageTitle, ThemeControl } from '../ui'

export function Landing() {
  const { journal, t } = useApp()
  const start = journal.profile ? '/today' : '/onboarding'
  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Brand />
          <nav aria-label={t('Main navigation', 'Navegação principal')} className="site-nav">
            <a href="#/learn">{t('Lessons', 'Lições')}</a>
            <a href="#/tutor">{t('Tutor', 'Tutor')}</a>
            <a href="#/guessword">GuessWord</a>
          </nav>
          <div className="header-actions">
            <LocaleControl />
            <ThemeControl />
            <a className="site-login" href="#/account">
              {t('Sign in', 'Entrar')}
            </a>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="site-main">
        <section className="landing-hero">
          <div className="landing-copy">
            <p className="kicker">
              <span className="dot" />
              {t('English for real life', 'Inglês para a vida real')}
            </p>
            <h1>
              <span>{t('Learn it.', 'Aprenda.')}</span> <span>{t('Say it.', 'Fale.')}</span>{' '}
              <span>{t('Live it.', 'Viva.')}</span>
            </h1>
            <p className="lede">
              {t(
                'Read stories you can picture. Find the words for your own ideas. Practice English a little every day, until it feels like yours.',
                'Leia histórias que você consegue imaginar. Encontre as palavras para suas ideias. Pratique um pouco de inglês por dia até se sentir à vontade.',
              )}
            </p>
            <div className="actions">
              <LinkButton to={start}>
                {journal.profile
                  ? t('Continue learning', 'Continuar aprendendo')
                  : t('Start learning', 'Começar a aprender')}
              </LinkButton>
              <a className="text-link" href="#/learn/corner-cafe">
                {t('Try a lesson', 'Experimentar uma lição')}
              </a>
            </div>
          </div>
          <CafeFigure caption />
        </section>
        <section className="landing-activities" aria-label={t('Ways to practice', 'Formas de praticar')}>
          <Feature
            icon={<BookOpen />}
            title={t('Read & listen', 'Ler e ouvir')}
            body={t(
              'Pick up English in stories and everyday scenes.',
              'Aprenda inglês em histórias e situações do dia a dia.',
            )}
            path="/learn"
          />
          <Feature
            icon={<MessageCircle />}
            title={t('Find your words', 'Encontre suas palavras')}
            body={t(
              'Write something of your own, get feedback, and try again.',
              'Escreva com suas palavras, receba feedback e tente de novo.',
            )}
            path="/tutor"
          />
          <Feature
            icon={<Layers3 />}
            title="GuessWord"
            body={t(
              'Play with new words and bring back the ones you missed.',
              'Jogue com palavras novas e revise as que você errou.',
            )}
            path="/guessword"
          />
        </section>
      </main>
      <footer className="site-footer">
        <span>Seyluno</span>
        <a href="#/settings">{t('Privacy & settings', 'Privacidade e configurações')}</a>
      </footer>
    </>
  )
}

function Feature({
  icon,
  title,
  body,
  path,
}: {
  icon: React.ReactNode
  title: string
  body: string
  path: string
}) {
  return (
    <a className="feature" href={`#${path}`}>
      <span className="feature-icon">{icon}</span>
      <div>
        <h2>{title}</h2>
        <p>{body}</p>
      </div>
      <ArrowRight className="feature-arrow" />
    </a>
  )
}

export function Today() {
  const { journal, progress, t } = useApp()
  const profile = journal.profile ?? defaultProfile
  const lesson = recommendedLesson(profile.level, profile.topics, progress.completed)
  const due = dueSkills(progress).length
  const localDate = new Intl.DateTimeFormat(journal.locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format()
  return (
    <>
      <PageTitle
        label={localDate}
        title={t('Today’s practice', 'Prática de hoje')}
        description={t(
          'A little English for wherever life takes you next.',
          'Um pouco de inglês para onde a vida levar você.',
        )}
      />
      <section className={`daily-lesson ${lesson.id === 'corner-cafe' ? 'daily-lesson-image' : ''}`}>
        <div className="daily-copy">
          <p className="kicker">
            <Coffee />
            {t('Recommended lesson', 'Lição recomendada')}
          </p>
          <h2>{t(lesson.title, lesson.titlePt)}</h2>
          <p>{t(lesson.summary, lesson.summaryPt)}</p>
          <div className="daily-meta">
            {lesson.level} <span>·</span> {lesson.minutes} min <span>·</span>{' '}
            {t('Read & listen', 'Ler e ouvir')}
          </div>
          <LinkButton to={`/learn/${lesson.id}`}>{t('Start lesson', 'Iniciar lição')}</LinkButton>
        </div>
        {lesson.id === 'corner-cafe' && <CafeFigure />}
      </section>
      <section className="today-next" aria-labelledby="next-title">
        <h2 id="next-title">{t('Keep going', 'Continue praticando')}</h2>
        <div className="feature-stack">
          <Feature
            icon={<Repeat2 />}
            title={t('Spaced review', 'Revisão espaçada')}
            body={
              due
                ? t(`${due} ready to review`, `${due} para revisar`)
                : t('Build your queue as you learn.', 'Monte sua fila enquanto aprende.')
            }
            path="/review"
          />
          <Feature
            icon={<Layers3 />}
            title={t('Daily GuessWord', 'GuessWord diário')}
            body={t('A fresh vocabulary challenge each day.', 'Um novo desafio de vocabulário por dia.')}
            path="/guessword/daily"
          />
          <Feature
            icon={<MessageCircle />}
            title={t('Writing coach', 'Treino de escrita')}
            body={t('Say something in your own words.', 'Diga algo com suas próprias palavras.')}
            path="/tutor"
          />
        </div>
      </section>
      <div className="today-foot">
        <span>{progress.xp} XP</span>
        <span>{t(`${profile.minutes} min daily goal`, `Meta de ${profile.minutes} min por dia`)}</span>
        {profile.showStreak && (
          <span>
            {t(`${streak(progress.days)}-day streak`, `${streak(progress.days)} dias seguidos`)}
          </span>
        )}
        <a href="#/progress">
          {t('View progress', 'Ver progresso')} <ArrowRight />
        </a>
      </div>
    </>
  )
}

export function Onboarding() {
  const { journal, saveProfile, t } = useApp()
  const [profile, setProfile] = useState(journal.profile ?? defaultProfile)
  const [placement, setPlacement] = useState(false)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const update = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setProfile((previous) => ({ ...previous, [key]: value }))
  const topics: [Topic, string, string][] = [
    ['everyday', 'Everyday life', 'Dia a dia'],
    ['travel', 'Travel', 'Viagem'],
    ['work', 'Work', 'Trabalho'],
    ['stories', 'Stories', 'Histórias'],
  ]
  const questions = [
    {
      prompt: '“The next train leaves at ten.” When is the departure?',
      choices: ['At nine', 'At ten', 'At eleven'],
      answer: 'At ten',
    },
    {
      prompt: '“The date is tentative.” What does that mean?',
      choices: ['It is final', 'It may change', 'It has already passed'],
      answer: 'It may change',
    },
  ]
  const finish = () => {
    saveProfile(profile)
    navigate('/today')
  }
  const applyPlacement = () => {
    const suggested: Level =
      answers[0] === questions[0].answer ? (answers[1] === questions[1].answer ? 'B1' : 'A2') : 'A1'
    update('level', suggested)
    setPlacement(false)
  }
  return (
    <div className="narrow">
      <PageTitle
        label={t('Your English course', 'Seu curso de inglês')}
        title={t('Make it your English', 'Aprenda inglês do seu jeito')}
        description={t(
          'Pick a starting point. You can change these choices any time.',
          'Escolha um ponto de partida. Você pode mudar suas escolhas a qualquer momento.',
        )}
      />
      <form
        className="paper form-stack"
        onSubmit={(event) => {
          event.preventDefault()
          finish()
        }}
      >
        <div className="field-grid">
          <label>
            {t('Language to study', 'Idioma para estudar')}
            <select value="en" onChange={() => undefined}>
              <option value="en">{t('English', 'Inglês')}</option>
            </select>
          </label>
          <label>
            {t('Language you know best', 'Idioma que você mais domina')}
            <select
              value={profile.primary}
              onChange={(event) => update('primary', event.target.value as Profile['primary'])}
            >
              <option value="pt-BR">Português (Brasil)</option>
              <option value="en">English</option>
              <option value="other">{t('Another language', 'Outro idioma')}</option>
            </select>
          </label>
          <label>
            {t('My goal', 'Meu objetivo')}
            <select
              value={profile.goal}
              onChange={(event) => update('goal', event.target.value as Profile['goal'])}
            >
              <option value="confidence">{t('Speak with confidence', 'Falar com confiança')}</option>
              <option value="travel">{t('Travel', 'Viajar')}</option>
              <option value="work">{t('Use English at work', 'Usar inglês no trabalho')}</option>
              <option value="study">{t('Study in English', 'Estudar em inglês')}</option>
            </select>
          </label>
          <label>
            {t('Starting level', 'Nível inicial')}
            <select
              value={profile.level}
              onChange={(event) => update('level', event.target.value as Level)}
            >
              {levels.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>{t('Topics I like', 'Assuntos de que gosto')}</legend>
          <div className="chips">
            {topics.map(([topic, en, pt]) => (
              <button
                type="button"
                key={topic}
                className="chip"
                aria-pressed={profile.topics.includes(topic)}
                onClick={() =>
                  update(
                    'topics',
                    profile.topics.includes(topic)
                      ? profile.topics.filter((value) => value !== topic)
                      : [...profile.topics, topic],
                  )
                }
              >
                {profile.topics.includes(topic) && <Check />}
                {t(en, pt)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="field-grid">
          <label>
            {t('Daily practice time', 'Tempo diário de prática')}
            <select
              value={profile.minutes}
              onChange={(event) => update('minutes', Number(event.target.value))}
            >
              {[5, 10, 15, 20].map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} min
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Name (optional)', 'Nome (opcional)')}
            <input
              autoComplete="given-name"
              maxLength={60}
              value={profile.name}
              onChange={(event) => update('name', event.target.value)}
            />
          </label>
        </div>
        <div className="actions">
          <button className="button button-primary">
            {t('Start my practice', 'Começar minha prática')}
            <ArrowRight />
          </button>
          <button
            type="button"
            className="text-link"
            aria-expanded={placement}
            onClick={() => setPlacement(!placement)}
          >
            {t('Try a short level check', 'Fazer um teste rápido de nível')}
          </button>
        </div>
      </form>
      {placement && (
        <section className="paper form-stack placement">
          <h2>{t('Quick reading check', 'Teste rápido de leitura')}</h2>
          <p>
            {t(
              'Two questions suggest a starting lesson. You can still choose any level.',
              'Duas perguntas sugerem uma lição inicial. Você ainda pode escolher qualquer nível.',
            )}
          </p>
          {questions.map(({ prompt, choices }, i) => (
            <fieldset key={prompt} lang="en">
              <legend>{prompt}</legend>
              {choices.map((choice) => (
                <label key={choice} className="radio-row">
                  <input
                    type="radio"
                    name={`placement-${i}`}
                    checked={answers[i] === choice}
                    onChange={() => setAnswers({ ...answers, [i]: choice })}
                  />
                  {choice}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            type="button"
            className="button button-secondary"
            disabled={Object.keys(answers).length < questions.length}
            onClick={applyPlacement}
          >
            {t('Use suggested starting level', 'Usar nível inicial sugerido')}
          </button>
        </section>
      )}
    </div>
  )
}
