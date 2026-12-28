import { useState, type FormEvent } from 'react'
import { accountMessage, type Account, type SyncStatus } from '../lib/useAccount'

const SYNC: Record<SyncStatus, string> = {
  syncing: 'Syncing…',
  synced: 'Your progress is saved in your account.',
  offline: 'No connection. Your answers are saved here and will sync later.',
  failed: 'Syncing failed. Your answers are still saved in this browser.',
}

export function AccountPanel({ account }: { account: Account }) {
  const { state, notice } = account
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  if (state.status === 'unavailable') return null

  async function run(action: () => Promise<void>, success?: string) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setPassword('')
      if (success) setMessage({ text: success, isError: false })
    } catch (error) {
      setMessage({ text: accountMessage(error), isError: true })
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(() => (creating ? account.signUp : account.signIn)(email.trim(), password))
  }

  function forgot() {
    if (!email.trim()) {
      setMessage({ text: 'Enter your email first.', isError: true })
      return
    }
    void run(
      () => account.resetPassword(email.trim()),
      'If there is an account with this email, a link to choose a new password is on its way.',
    )
  }

  return (
    <section className="account" aria-labelledby="account-title">
      <h2 id="account-title">Account</h2>
      {state.status === 'loading' && <p className="muted">Loading…</p>}
      {state.status === 'signedIn' && (
        <>
          <p className="account-email">{state.email}</p>
          <p className="muted" role="status">
            {SYNC[state.sync]}
            {state.problem && ` (${state.problem})`}
          </p>
          <div className="account-buttons">
            <button
              type="button"
              className="button"
              onClick={account.syncNow}
              disabled={busy || state.sync === 'syncing'}
            >
              Sync now
            </button>
            <button type="button" className="button" onClick={() => void run(account.signOut)} disabled={busy}>
              Sign out
            </button>
          </div>
        </>
      )}
      {state.status === 'signedOut' && (
        <form onSubmit={submit}>
          <p className="muted">
            {creating
              ? 'What you have learned here moves into the new account.'
              : 'Sign in to keep the same progress on all your devices.'}
          </p>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete={creating ? 'new-password' : 'current-password'}
              minLength={creating ? 6 : undefined}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button type="submit" className="button is-primary" disabled={busy}>
            {creating ? 'Create account' : 'Sign in'}
          </button>
          <div className="account-links">
            <button
              type="button"
              onClick={() => {
                setCreating(!creating)
                setMessage(null)
              }}
            >
              {creating ? 'I already have an account' : 'Create an account'}
            </button>
            {!creating && (
              <button type="button" onClick={forgot} disabled={busy}>
                Forgot password
              </button>
            )}
          </div>
        </form>
      )}
      {(message || notice) && (
        <p className={message?.isError ? 'error' : 'account-notice'} role="alert">
          {message?.text ?? notice}
        </p>
      )}
    </section>
  )
}
