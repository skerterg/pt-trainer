// The only file that talks to Firebase. It is loaded on demand, so the app stays small without an account.
import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore/lite'
import { firebaseConfig, useEmulators } from '../firebase-config'
import { merge, parse, serialize, type SyncData } from './merge'

const VERSION = 1

const app = initializeApp(firebaseConfig!)
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
const firestore = getFirestore(app)

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(firestore, '127.0.0.1', 8180)
}

export interface CloudUser {
  uid: string
  email: string
}

export function watchUser(onUser: (user: CloudUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => onUser(user && { uid: user.uid, email: user.email ?? '' }))
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password)
}

export async function signUp(email: string, password: string): Promise<void> {
  await createUserWithEmailAndPassword(auth, email, password)
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email)
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth)
}

/**
 * Merges this device's data into the account and returns what the account held before,
 * or null if it was empty. A transaction, so two devices syncing at once lose nothing.
 */
export async function exchange(uid: string, local: SyncData): Promise<SyncData | null> {
  const ref = doc(firestore, 'users', uid)
  return runTransaction(firestore, async (transaction) => {
    const snapshot = await transaction.get(ref)
    let remote: SyncData | null = null
    if (snapshot.exists()) {
      const saved = snapshot.data() as { version: number; data: string }
      if (saved.version > VERSION) throw new Error('This app is out of date. Close it and open it again.')
      remote = parse(saved.data)
      if (serialize(merge(local, remote)) === saved.data) return remote
    }
    transaction.set(ref, {
      version: VERSION,
      data: serialize(remote ? merge(local, remote) : local),
      updatedAt: serverTimestamp(),
    })
    return remote
  })
}
