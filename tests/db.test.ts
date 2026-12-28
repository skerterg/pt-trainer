import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { loadState, logAttempt, saveProgress, saveSettings } from '../src/lib/db'
import { markLearned } from '../src/lib/leitner'

it('starts empty, then returns what was saved', async () => {
  const empty = await loadState()
  expect(empty).toEqual({ progress: new Map(), days: new Set(), settings: { dailyNew: 10, speechCheck: false } })

  const item = markLearned(7, '2026-12-22')
  await saveProgress(item, '2026-12-22')
  await saveSettings({ dailyNew: 20, speechCheck: true })
  await logAttempt({
    sentenceId: 7, mode: 'learn', at: '', method: 'override', transcript: 'x', score: 0, passed: true,
  })

  const saved = await loadState()
  expect(saved.progress.get(7)).toEqual(item)
  expect(saved.days).toEqual(new Set(['2026-12-22']))
  expect(saved.settings).toEqual({ dailyNew: 20, speechCheck: true })
})
