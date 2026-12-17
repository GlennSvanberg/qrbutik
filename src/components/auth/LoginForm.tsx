import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { authClient } from '../../lib/authClient'
import {
  isDevMagicLinkEnabled,
  maybeOpenDevMagicLink,
} from '../../lib/devMagicLink'
import { trackFunnelEvent } from '../../lib/umamiBootstrap'

type LoginFormProps = {
  redirectTo?: string
  title?: string
  description?: string
  inviteHint?: string
  showCreateLink?: boolean
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  )
}

export function LoginForm({
  redirectTo = '/admin',
  title = 'Logga in',
  description = 'Logga in med e-postlänk eller Google.',
  inviteHint,
  showCreateLink = true,
}: LoginFormProps) {
  const [email, setEmail] = useState('')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isMagicLinkSubmitting, setIsMagicLinkSubmitting] = useState(false)
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)

  const isBusy = isMagicLinkSubmitting || isGoogleSubmitting
  const isTrialSignup = redirectTo.startsWith('/skapa')

  const noteSignupStarted = () => {
    if (isTrialSignup) trackFunnelEvent('signup_started')
  }

  return (
    <div className="relaxed-surface mx-auto flex w-full max-w-xl flex-col gap-6 p-8">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-subtle">
          QRButik.se
        </p>
        <h1 className="text-2xl font-semibold text-brand-foreground">{title}</h1>
        <p className="text-sm text-brand-muted">{description}</p>
        {inviteHint ? (
          <p className="mt-2 text-sm font-medium text-brand">{inviteHint}</p>
        ) : null}
      </header>

      <form
        className="flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          setStatusMessage(null)
          setErrorMessage(null)
          const trimmedEmail = email.trim()
          if (!trimmedEmail) {
            setStatusMessage('Fyll i en e-postadress.')
            return
          }
          setIsMagicLinkSubmitting(true)
          noteSignupStarted()
          setStatusMessage('Skickar inloggningsmejl...')
          try {
            await authClient.signIn.magicLink(
              { email: trimmedEmail, callbackURL: redirectTo },
              {
                onSuccess: async () => {
                  setStatusMessage(
                    isDevMagicLinkEnabled()
                      ? 'Devmode: öppnar inloggningen direkt.'
                      : 'Inloggningsmejl skickat. Kolla inkorgen.',
                  )
                  await maybeOpenDevMagicLink(trimmedEmail)
                },
                onError: (ctx) =>
                  setErrorMessage(ctx.error.message || 'Något gick fel.'),
              },
            )
          } finally {
            setIsMagicLinkSubmitting(false)
          }
        }}
      >
        <label className="flex flex-col gap-2 text-sm text-brand-muted">
          E-post
          <input
            type="email"
            required
            autoComplete="email"
            disabled={isBusy}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="relaxed-input h-12 cursor-text px-4 text-base text-brand-foreground outline-none disabled:cursor-not-allowed disabled:opacity-60"
          />
        </label>
        <button
          type="submit"
          disabled={isBusy}
          className="relaxed-primary-button h-12 cursor-pointer px-6 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isMagicLinkSubmitting ? 'Skickar...' : 'Skicka inloggningslänk'}
        </button>
      </form>

      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-brand-border" />
        <span className="text-xs uppercase tracking-wide text-subtle">
          eller
        </span>
        <div className="h-px flex-1 bg-brand-border" />
      </div>

      <button
        type="button"
        disabled={isBusy}
        onClick={async () => {
          setStatusMessage(null)
          setErrorMessage(null)
          setIsGoogleSubmitting(true)
          noteSignupStarted()
          try {
            await authClient.signIn.social(
              { provider: 'google', callbackURL: redirectTo },
              {
                onError: (ctx) =>
                  setErrorMessage(ctx.error.message || 'Något gick fel.'),
              },
            )
          } finally {
            setIsGoogleSubmitting(false)
          }
        }}
        className="flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-brand-border bg-surface px-6 text-base font-semibold text-brand-foreground shadow-sm transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GoogleIcon />
        {isGoogleSubmitting ? 'Omdirigerar...' : 'Fortsätt med Google'}
      </button>

      {statusMessage ? (
        <p className="text-sm text-brand-muted">{statusMessage}</p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-rose-600">{errorMessage}</p>
      ) : null}

      {showCreateLink ? (
        <p className="text-center text-sm text-brand-muted">
          Ny förening?{' '}
          <Link
            to="/logga-in"
            search={{ redirect: '/skapa' }}
            className="cursor-pointer font-semibold text-brand hover:underline"
            data-umami-event="signup_started"
          >
            Logga in och skapa förening
          </Link>
        </p>
      ) : null}
    </div>
  )
}
