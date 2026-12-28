import type { Day, Progress } from '../types'

/** What an account stores. The microphone setting stays on the device, because it depends on the browser. */
export interface SyncData {
  progress: Progress[]
  days: Day[]
  dailyNew: number
  dailyNewAt: number
}

export function newer(a: Progress | undefined, b: Progress): Progress {
  return a && a.updatedAt >= b.updatedAt ? a : b
}

/** For each sentence the most recent answer wins. Practice days from both sides count. */
export function merge(local: SyncData, remote: SyncData): SyncData {
  const progress = new Map(remote.progress.map((item) => [item.id, item]))
  for (const item of local.progress) progress.set(item.id, newer(progress.get(item.id), item))
  const settings = local.dailyNewAt > remote.dailyNewAt ? local : remote
  return {
    progress: [...progress.values()],
    days: [...new Set([...local.days, ...remote.days])],
    dailyNew: settings.dailyNew,
    dailyNewAt: settings.dailyNewAt,
  }
}

/** The same data always gives the same text, so two versions can be compared. */
export function serialize({ progress, days, dailyNew, dailyNewAt }: SyncData): string {
  return JSON.stringify({
    progress: [...progress]
      .sort((a, b) => a.id - b.id)
      .map(({ id, box, due, learnedOn, passedRecall, failedOn, updatedAt }) => ({
        id, box, due, learnedOn, passedRecall, failedOn, updatedAt,
      })),
    days: [...days].sort(),
    dailyNew,
    dailyNewAt,
  })
}

/** Throws on anything unexpected, so damaged data is never merged or overwritten. */
export function parse(text: string): SyncData {
  const data = JSON.parse(text) as SyncData
  const valid =
    Array.isArray(data.progress) &&
    data.progress.every((item) => Number.isInteger(item.id) && Number.isFinite(item.updatedAt) && !!item.due) &&
    Array.isArray(data.days) &&
    Number.isFinite(data.dailyNew) &&
    Number.isFinite(data.dailyNewAt)
  if (!valid) throw new Error('The saved progress in the account could not be read.')
  return data
}
