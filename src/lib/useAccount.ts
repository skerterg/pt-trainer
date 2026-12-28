import { useCallback, useEffect, useRef, useState } from 'react'
import { firebaseConfig } from '../firebase-config'
import { clearAll, loadState, mergeIntoDb, toSyncData } from './db'
import type { SyncData } from './merge'

/** Whose progress this browser holds. Kept when a sign-in expires, so accounts never get mixed. */
const OWNER_KEY = 'pt-trainer-owner'
const SYNC_DELAY_MS = 5_000
const RETRY_MS = 60_000

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'failed'

export type AccountState =
  | { status: 'unavailable' | 'loading' | 'signedOut' }
  | { status: 'signedIn'; email: string; sync: SyncStatus; problem?: string }

export interface Account {
  state: AccountState
  /** Something the user should know after signing out or being refused. */
  notice: string | null
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  resetPassword(email: string): Promise<void>
  signOut(): Promise<void>
  syncNow(): void
  /** Call after every local change. */
  changed(): void
}

const OTHER_ACCOUNT =
  'This browser still holds progress from a different account. Sign in with that account and sign out first.'

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'The email or password is not right.',
  'auth/wrong-password': 'The email or password is not right.',
  'auth/user-not-found': 'The email or password is not right.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/email-already-in-use': 'There is already an account with this email. Sign in instead.',
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Choose a longer password.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'There is no connection. Try again when you are online.',
  'auth/admin-restricted-operation': 'New accounts are closed for this app.',
  'auth/operation-not-allowed': 'New accounts are closed for this app.',
}

/** What Firebase reports when it cannot be reached. "unknown" is its code for a failed request. */
const UNREACHABLE = new Set(['unavailable', 'unknown', 'deadline-exceeded', 'auth/network-request-failed'])

const codeOf = (error: unknown) => (error as { code?: string }).code ?? ''

export function accountMessage(error: unknown): string {
  const code = codeOf(error)
  return MESSAGES[code] ?? (code ? `Something went wrong (${code}).` : (error as Error).message)
}

export function useAccount(callbacks: { onRemote(remote: SyncData): void; onCleared(): void }): Account {
  const [state, setState] = useState<AccountState>(() => {
    if (!firebaseConfig) return { status: 'unavailable' }
    return { status: localStorage.getItem(OWNER_KEY) ? 'loading' : 'signedOut' }
  })
  const [notice, setNotice] = useState<string | null>(null)

  const latest = useRef(callbacks)
  latest.current = callbacks
  const uid = useRef<string | null>(null)
  const running = useRef<Promise<boolean> | null>(null)
  const again = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const started = useRef<Promise<typeof import('./cloud')> | null>(null)

  /** Resolves to whether everything on this device is now in the account. */
  const sync = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current)
    if (running.current) {
      again.current = true
      return running.current
    }
    const setSync = (status: SyncStatus, problem?: string) =>
      setState((current) => (current.status === 'signedIn' ? { ...current, sync: status, problem } : current))

    const waitForConnection = () => {
      setSync('offline')
      timer.current = setTimeout(() => void sync(), RETRY_MS)
    }
    if (uid.current && !navigator.onLine) {
      waitForConnection()
      return Promise.resolve(false)
    }

    const run = async () => {
      try {
        const cloud = await import('./cloud')
        do {
          again.current = false
          if (!uid.current) return false
          setSync('syncing')
          const remote = await cloud.exchange(uid.current, toSyncData(await loadState()))
          if (remote) {
            await mergeIntoDb(remote)
            latest.current.onRemote(remote)
          }
        } while (again.current)
        setSync('synced')
        return true
      } catch (error) {
        if (!navigator.onLine || UNREACHABLE.has(codeOf(error))) waitForConnection()
        else {
          console.error(error)
          setSync('failed', codeOf(error) || (error as Error).message)
        }
        return false
      } finally {
        running.current = null
      }
    }
    running.current = run()
    return running.current
  }, [])

  /** Loads Firebase and follows the sign-in state. Runs once. */
  const start = useCallback(() => {
    started.current ??= import('./cloud').then((cloud) => {
      cloud.watchUser((user) => {
        if (!user) {
          uid.current = null
          setState({ status: 'signedOut' })
          return
        }
        const owner = localStorage.getItem(OWNER_KEY)
        if (owner && owner !== user.uid) {
          setNotice(OTHER_ACCOUNT)
          void cloud.signOut()
          return
        }
        localStorage.setItem(OWNER_KEY, user.uid)
        uid.current = user.uid
        setNotice(null)
        setState({ status: 'signedIn', email: user.email, sync: 'syncing' })
        void sync()
      })
      return cloud
    })
    started.current.catch(() => {
      started.current = null
      setState({ status: 'signedOut' })
    })
    return started.current
  }, [sync])

  useEffect(() => {
    if (firebaseConfig && localStorage.getItem(OWNER_KEY)) void start().catch(console.error)
  }, [start])

  // Fetch what other devices did when the app comes back, and send what is left when it goes away.
  useEffect(() => {
    const refresh = () => {
      if (uid.current) void sync()
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      clearTimeout(timer.current)
    }
  }, [sync])

  const changed = useCallback(() => {
    if (!uid.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void sync(), SYNC_DELAY_MS)
  }, [sync])

  return {
    state,
    notice,
    changed,
    syncNow: () => void sync(),
    async signIn(email, password) {
      setNotice(null)
      await (await start()).signIn(email, password)
    },
    async signUp(email, password) {
      setNotice(null)
      if (localStorage.getItem(OWNER_KEY)) throw new Error(OTHER_ACCOUNT)
      await (await start()).signUp(email, password)
    },
    async resetPassword(email) {
      await (await start()).resetPassword(email)
    },
    async signOut() {
      const cloud = await start()
      const saved = await sync()
      await cloud.signOut()
      if (saved) {
        await clearAll()
        localStorage.removeItem(OWNER_KEY)
        latest.current.onCleared()
      } else {
        setNotice('Signed out. Some answers are not in your account yet, so this browser keeps them until you sign in again.')
      }
    },
  }
}
