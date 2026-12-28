import 'fake-indexeddb/auto'
import { beforeEach, expect, it } from 'vitest'
import {
  clearAll, DEFAULT_SETTINGS, loadState, logAttempt, mergeIntoDb, mergeState, saveProgress, saveSettings, toSyncData,
} from '../src/lib/db'
import { markLearned } from '../src/lib/leitner'
import type { Progress, Settings } from '../src/types'

const DAY = '2026-12-22'
const item = (id: number, updatedAt: number): Progress => ({ ...markLearned(id, DAY), updatedAt })
const attempt = (sentenceId: number, at: string) =>
  logAttempt({ sentenceId, mode: 'recall', at, method: 'self', transcript: null, score: null, passed: true })

beforeEach(clearAll)

it('starts empty, then returns what was saved', async () => {
  expect(await loadState()).toEqual({ progress: new Map(), days: new Set(), settings: DEFAULT_SETTINGS })
  const settings = { dailyNew: 20, dailyNewAt: 5, speechCheck: true }
  await saveProgress(item(7, 100), DAY)
  await saveSettings(settings)
  expect(await loadState()).toEqual({ progress: new Map([[7, item(7, 100)]]), days: new Set([DAY]), settings })
})

it('dates progress from before accounts by its last attempt', async () => {
  const { updatedAt: _, ...old } = item(1, 0)
  await saveProgress(old as Progress, DAY)
  await saveProgress({ ...old, id: 2 } as Progress, DAY)
  await saveSettings({ dailyNew: 5, speechCheck: false } as Settings)
  await attempt(1, '2026-12-23T10:00:00.000Z')
  await attempt(1, '2026-12-22T10:00:00.000Z')
  for (let i = 0; i < 2; i++) {
    const { progress, settings } = await loadState()
    expect(progress.get(1)?.updatedAt).toBe(Date.parse('2026-12-23T10:00:00.000Z'))
    expect(progress.get(2)?.updatedAt).toBe(Date.parse(DAY))
    expect(settings).toMatchObject({ dailyNew: 5, dailyNewAt: 1 })
  }
})

it('takes over only newer data from the account, the same way on disk and on screen', async () => {
  await saveProgress(item(1, 100), DAY)
  await saveProgress(item(2, 300), DAY)
  await saveSettings({ dailyNew: 5, dailyNewAt: 10, speechCheck: true })
  const before = await loadState()
  const remote = {
    progress: [item(1, 200), item(2, 200), item(3, 50)], days: ['2026-12-20'], dailyNew: 30, dailyNewAt: 20,
  }
  await mergeIntoDb(remote)
  const after = await loadState()
  expect([...after.progress.values()].map((entry) => entry.updatedAt)).toEqual([200, 300, 50])
  expect(after.days).toEqual(new Set([DAY, '2026-12-20']))
  expect(after.settings).toEqual({ dailyNew: 30, dailyNewAt: 20, speechCheck: true })
  expect(toSyncData(mergeState(before, remote)).progress.length).toBe(3)
  expect(mergeState(before, remote)).toEqual(after)
})
