export interface FirebaseConfig {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

/**
 * Identifies the Firebase project. These values are public by design: what protects
 * the data is the sign-in together with firestore.rules. While this is null, the app
 * has no account section and works on one device only.
 */
const projectConfig: FirebaseConfig | null = null

/** Set only when testing against the Firebase emulators on this computer. */
export const useEmulators = import.meta.env.VITE_FIREBASE_EMULATORS === '1'

export const firebaseConfig: FirebaseConfig | null = useEmulators
  ? { apiKey: 'demo', authDomain: 'localhost', projectId: 'demo-pt-trainer', appId: 'demo' }
  : projectConfig
