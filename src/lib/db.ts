import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Attempt, Day, Progress, Settings } from '../types'

interface Schema extends DBSchema {
  progress: { key: number; value: Progress }
  attempts: { key: number; value: Attempt; indexes: { sentenceId: number } }
  days: { key: Day; value: Day }
  settings: { key: string; value: Settings }
}

export const DEFAULT_SETTINGS: Settings = { dailyNew: 10, speechCheck: false }

let connection: Promise<IDBPDatabase<Schema>> | null = null

function db() {
  connection ??= openDB<Schema>('pt-trainer', 1, {
    upgrade(database) {
      database.createObjectStore('progress', { keyPath: 'id' })
      database.createObjectStore('attempts', { autoIncrement: true }).createIndex('sentenceId', 'sentenceId')
      database.createObjectStore('days')
      database.createObjectStore('settings')
    },
  })
  return connection
}

export interface SavedState {
  progress: Map<number, Progress>
  days: Set<Day>
  settings: Settings
}

export async function loadState(): Promise<SavedState> {
  const database = await db()
  const [progress, days, settings] = await Promise.all([
    database.getAll('progress'),
    database.getAllKeys('days'),
    database.get('settings', 'settings'),
  ])
  return {
    progress: new Map(progress.map((item) => [item.id, item])),
    days: new Set(days),
    settings: { ...DEFAULT_SETTINGS, ...settings },
  }
}

/** Saves the new progress and the practice day together, so neither is stored without the other. */
export async function saveProgress(progress: Progress, today: Day): Promise<void> {
  const tx = (await db()).transaction(['progress', 'days'], 'readwrite')
  await Promise.all([
    tx.objectStore('progress').put(progress),
    tx.objectStore('days').put(today, today),
    tx.done,
  ])
}

export async function logAttempt(attempt: Attempt): Promise<void> {
  await (await db()).add('attempts', attempt)
}

export async function saveSettings(settings: Settings): Promise<void> {
  await (await db()).put('settings', settings, 'settings')
}
