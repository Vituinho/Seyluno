import { ArrowRight, Mail } from 'lucide-react'
import { useState } from 'react'
import { navigate, useApp } from '../app-state'
import { LinkButton, PageTitle } from '../ui'

const endpoints = {
  login: 'sign-in/email',
  register: 'sign-up/email',
  recover: 'request-password-reset',
}
type Step = keyof typeof endpoints | 'password' | 'ready'

export function AccountPage({ step = 'login', token }: { step?: Step; token?: string }) {
  const { account, t } = useApp()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const title = {
    login: t('Sign in to Seyluno', 'Entre no Seyluno'),
    register: t('Create your account', 'Crie sua conta'),
    recover: t('Recover your account', 'Recupere sua conta'),
    password: t('Set your password', 'Defina sua senha'),
    ready: t('Your password is ready', 'Sua senha está pronta'),
  }[step]
  const submit = async (form: HTMLFormElement) => {
    const values = Object.fromEntries(new FormData(form))
    if (step === 'ready') return
    if (step === 'password' && values.newPassword !== values.confirmPassword) {
      setError(t('Enter the same password in both fields.', 'Digite a mesma senha nos dois campos.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const endpoint = step === 'password' ? 'reset-password' : endpoints[step]
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(step === 'password' ? { token, newPassword: values.newPassword } : values),
        signal: AbortSignal.timeout(12_000),
      })
      if (!response.ok) {
        if (response.status === 429) {
          setError(
            t(
              'Too many requests. Wait a minute and try again.',
              'Muitas solicitações. Aguarde um minuto e tente novamente.',
            ),
          )
        } else if (step === 'password' && response.status === 400) {
          setError(
            t(
              'This link is invalid, expired, or already used. Request a new link below.',
              'Este link é inválido, expirou ou já foi usado. Solicite outro abaixo.',
            ),
          )
        } else if (step === 'login' && response.status < 500) {
          setError(
            t(
              'Check your email and password. If you just registered, open your activation email first.',
              'Confira o e-mail e a senha. Se você acabou de se cadastrar, abra primeiro o e-mail de ativação.',
            ),
          )
        } else {
          setError(
            t(
              'The account request could not be completed. Try again shortly.',
              'Não foi possível concluir a solicitação. Tente novamente em instantes.',
            ),
          )
        }
        return
      }
      if (step === 'password') {
        await account.refresh()
        window.location.replace('#/account/ready')
      } else if (step === 'login') {
        await account.refresh()
        navigate('/today')
      } else {
        setSent(true)
      }
    } catch {
      setError(
        t(
          'The account service is unavailable. Try again later.',
          'O serviço de conta está indisponível. Tente novamente mais tarde.',
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <PageTitle
        title={title}
        description={
          step === 'register'
            ? t(
                'Verify your email and choose a password from the link we send you.',
                'Confirme seu e-mail e escolha uma senha pelo link que enviaremos.',
              )
            : step === 'login'
              ? t(
                  'Keep your practice with you across devices.',
                  'Leve sua prática para outros dispositivos.',
                )
              : undefined
        }
      />
      {account.loading ? (
        <p role="status">{t('Checking account service…', 'Verificando serviço de conta…')}</p>
      ) : step === 'ready' ? (
        <LinkButton to="/account">{t('Sign in', 'Entrar')}</LinkButton>
      ) : account.user && step === 'login' ? (
        <LinkButton to="/today">{t('Go to my practice', 'Ir para minha prática')}</LinkButton>
      ) : !account.enabled ? (
        <div className="paper form-stack">
          <p>
            {t(
              'Accounts are unavailable on this server. You can still learn as a guest.',
              'Contas estão indisponíveis neste servidor. Você ainda pode aprender como visitante.',
            )}
          </p>
          <div className="actions">
            <LinkButton to="/onboarding">
              {t('Continue as a guest', 'Continuar como visitante')}
            </LinkButton>
            <button
              className="text-link"
              type="button"
              onClick={() => {
                void account.refresh()
              }}
            >
              {t('Retry account service', 'Tentar serviço de conta novamente')}
            </button>
          </div>
        </div>
      ) : sent ? (
        <section className="paper form-stack" role="status">
          <span className="feature-icon">
            <Mail />
          </span>
          <h2>{t('Check your email', 'Confira seu e-mail')}</h2>
          <p>
            {t(
              'If a link can be sent to that address, it will arrive shortly and stay valid for 30 minutes.',
              'Se for possível enviar um link para esse endereço, ele chegará em breve e será válido por 30 minutos.',
            )}
          </p>
          <a className="text-link" href="#/account">
            {t('Return to sign in', 'Voltar para entrar')}
          </a>
        </section>
      ) : (
        <form
          className="paper form-stack"
          onSubmit={(event) => {
            event.preventDefault()
            if (!busy) void submit(event.currentTarget)
          }}
        >
          {step === 'register' && (
            <label>
              {t('Name', 'Nome')}
              <input name="name" autoComplete="name" required maxLength={60} />
            </label>
          )}
          {step !== 'password' && (
            <label>
              {t('Email', 'E-mail')}
              <input name="email" type="email" autoComplete="email" maxLength={254} required />
            </label>
          )}
          {step === 'login' && (
            <label>
              {t('Password', 'Senha')}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
          )}
          {step === 'password' && (
            <>
              <label>
                {t('New password', 'Nova senha')}
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                  aria-describedby="password-help"
                />
              </label>
              <label>
                {t('Confirm new password', 'Confirme a nova senha')}
                <input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              <p id="password-help" className="muted">
                {t('Use at least 12 characters.', 'Use pelo menos 12 caracteres.')}
              </p>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="button button-primary" disabled={busy}>
              {busy
                ? t('Please wait…', 'Aguarde…')
                : {
                    login: t('Sign in', 'Entrar'),
                    register: t('Send activation link', 'Enviar link de ativação'),
                    recover: t('Send account link', 'Enviar link da conta'),
                    password: t('Save password', 'Salvar senha'),
                  }[step]}
              <ArrowRight />
            </button>
            {step === 'login' ? (
              <a className="text-link" href="#/account/register">
                {t('Create an account', 'Criar uma conta')}
              </a>
            ) : (
              <a className="text-link" href="#/account">
                {t('Return to sign in', 'Voltar para entrar')}
              </a>
            )}
          </div>
          {(step === 'login' || step === 'password') && (
            <a className="text-link" href="#/account/recover">
              {t(
                'Forgot password or need a new activation link?',
                'Esqueceu a senha ou precisa de outro link de ativação?',
              )}
            </a>
          )}
          {step === 'login' && (
            <a className="text-link" href="#/onboarding">
              {t('Continue as a guest', 'Continuar como visitante')}
            </a>
          )}
        </form>
      )}
    </div>
  )
}
