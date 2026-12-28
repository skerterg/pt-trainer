import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Attempt, Day, Progress, Settings } from '../types'
import { merge, newer, type SyncData } from './merge'

interface Schema extends DBSchema {
  progress: { key: number; value: Progress }
  attempts: { key: number; value: Attempt; indexes: { sentenceId: number } }
  days: { key: Day; value: Day }
  settings: { key: string; value: Settings }
}

export const DEFAULT_SETTINGS: Settings = { dailyNew: 10, dailyNewAt: 0, speechCheck: false }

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

/** Progress saved before accounts existed has no time, so it is taken from the attempt log. */
async function readProgress(database: IDBPDatabase<Schema>): Promise<Progress[]> {
  const items = await database.getAll('progress')
  if (items.every((item) => item.updatedAt !== undefined)) return items

  const lastAttempt = new Map<number, number>()
  for (const { sentenceId, at } of await database.getAll('attempts')) {
    lastAttempt.set(sentenceId, Math.max(lastAttempt.get(sentenceId) ?? 0, Date.parse(at) || 0))
  }
  const tx = database.transaction('progress', 'readwrite')
  // Read again inside the transaction, so an answer saved in the meantime is not overwritten.
  const dated = (await tx.store.getAll()).map((item) => ({
    ...item,
    updatedAt: item.updatedAt ?? lastAttempt.get(item.id) ?? Date.parse(item.learnedOn),
  }))
  await Promise.all([...dated.map((item) => tx.store.put(item)), tx.done])
  return dated
}

export function toSyncData({ progress, days, settings }: SavedState): SyncData {
  return {
    progress: [...progress.values()],
    days: [...days],
    dailyNew: settings.dailyNew,
    dailyNewAt: settings.dailyNewAt,
  }
}

export function mergeState(state: SavedState, remote: SyncData): SavedState {
  const merged = merge(toSyncData(state), remote)
  return {
    progress: new Map(merged.progress.map((item) => [item.id, item])),
    days: new Set(merged.days),
    settings: { ...state.settings, dailyNew: merged.dailyNew, dailyNewAt: merged.dailyNewAt },
  }
}

/** Takes over what is newer in the account, without touching answers given in the meantime. */
export async function mergeIntoDb(remote: SyncData): Promise<void> {
  const tx = (await db()).transaction(['progress', 'days', 'settings'], 'readwrite')
  const progress = tx.objectStore('progress')
  for (const item of remote.progress) {
    const local = await progress.get(item.id)
    if (newer(local, item) !== local) await progress.put(item)
  }
  for (const day of remote.days) await tx.objectStore('days').put(day, day)
  const settings = tx.objectStore('settings')
  const local = { ...DEFAULT_SETTINGS, ...(await settings.get('settings')) }
  if (remote.dailyNewAt > local.dailyNewAt) {
    await settings.put({ ...local, dailyNew: remote.dailyNew, dailyNewAt: remote.dailyNewAt }, 'settings')
  }
  await tx.done
}

/** Removes this device's copy, after it is safe in the account. */
export async function clearAll(): Promise<void> {
  const tx = (await db()).transaction(['progress', 'attempts', 'days', 'settings'], 'readwrite')
  await Promise.all([
    tx.objectStore('progress').clear(),
    tx.objectStore('attempts').clear(),
    tx.objectStore('days').clear(),
    tx.objectStore('settings').clear(),
    tx.done,
  ])
}

export async function loadState(): Promise<SavedState> {
  const database = await db()
  const [progress, days, settings] = await Promise.all([
    readProgress(database),
    database.getAllKeys('days'),
    database.get('settings', 'settings'),
  ])
  return {
    progress: new Map(progress.map((item) => [item.id, item])),
    days: new Set(days),
    // Settings saved before accounts existed have no time, but still count as chosen by the user.
    settings: { ...DEFAULT_SETTINGS, ...(settings && { dailyNewAt: 1 }), ...settings },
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
