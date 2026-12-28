import { useEffect, useMemo, useState } from 'react'
import data from '../data/sentences.json'
import type { AttemptDetails } from './components/LearnCard'
import { saveForOffline, stopAudio, unlockAudio } from './lib/audio'
import {
  DEFAULT_SETTINGS,
  loadState,
  logAttempt,
  mergeState,
  saveProgress,
  saveSettings,
  type SavedState,
} from './lib/db'
import { currentBlock, gradeRecall, markLearned, stamp, streak, toDay } from './lib/leitner'
import {
  buildPractice,
  buildSteps,
  learnedBlocks,
  moreSentences,
  planToday,
  type Step,
  type TodayPlan,
} from './lib/session'
import { useAccount } from './lib/useAccount'
import { Blocks } from './screens/Blocks'
import { Home } from './screens/Home'
import { Session } from './screens/Session'
import { Settings } from './screens/Settings'
import { Stats } from './screens/Stats'
import type { Mode, Progress, Sentence, Settings as SettingsValues } from './types'

const sentences: Sentence[] = data
const byId = new Map(sentences.map((sentence) => [sentence.id, sentence]))

const BLOCKS_AHEAD = 3

const TABS = [
  { id: 'home', label: 'Today' },
  { id: 'blocks', label: 'Blocks' },
  { id: 'stats', label: 'Stats' },
  { id: 'settings', label: 'Settings' },
] as const

type Tab = (typeof TABS)[number]['id']

export function App() {
  const [state, setState] = useState<SavedState | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [session, setSession] = useState<{ key: number; steps: Step[]; canContinue: boolean } | null>(null)
  const [today, setToday] = useState(() => toDay(new Date()))

  useEffect(() => {
    loadState().then(setState, () => setLoadFailed(true))
  }, [])

  const account = useAccount({
    onRemote: (remote) => setState((current) => current && mergeState(current, remote)),
    onCleared: () => setState({ progress: new Map(), days: new Set(), settings: DEFAULT_SETTINGS }),
  })

  // An installed app can stay open overnight, so check the date whenever it comes back.
  useEffect(() => {
    const refresh = () => setToday(toDay(new Date()))
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(refresh, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [])

  const block = useMemo(() => (state ? currentBlock(sentences, state.progress) : null), [state])

  // Keep every unlocked block and the next few available offline, enough for some days without a connection.
  const loaded = state !== null
  useEffect(() => {
    if (!loaded) return
    const last = block === null ? Infinity : block + BLOCKS_AHEAD
    void saveForOffline(sentences.filter((item) => item.block <= last).map((item) => item.id))
  }, [loaded, block])

  if (loadFailed) {
    return (
      <main className="screen">
        <h1 className="screen-title">Storage is blocked</h1>
        <p className="muted">
          This app keeps your progress in the browser, which is not allowing it. Leave private browsing or allow site
          data, then reload.
        </p>
      </main>
    )
  }
  if (!state) return null

  const { progress, days, settings } = state

  async function store(change: Progress, day: string) {
    const item = stamp(change, progress.get(change.id), Date.now())
    await saveProgress(item, day)
    setState((current) =>
      current && {
        ...current,
        progress: new Map(current.progress).set(item.id, item),
        days: new Set(current.days).add(day),
      },
    )
    account.changed()
  }

  function recordAttempt(sentenceId: number, mode: Mode, details: AttemptDetails) {
    // The log is only for later analysis, so a failure must not interrupt practice.
    logAttempt({ sentenceId, mode, at: new Date().toISOString(), ...details }).catch(console.error)
  }

  async function learned(sentenceId: number) {
    const day = toDay(new Date())
    if (!progress.has(sentenceId)) await store(markLearned(sentenceId, day), day)
  }

  async function recalled(sentenceId: number, passed: boolean) {
    const item = progress.get(sentenceId)
    if (!item) return
    const day = toDay(new Date())
    await store(gradeRecall(item, passed, day), day)
  }

  function changeSettings(values: SettingsValues) {
    const next = values.dailyNew === settings.dailyNew ? values : { ...values, dailyNewAt: Date.now() }
    setState((current) => current && { ...current, settings: next })
    saveSettings(next).then(account.changed, console.error)
  }

  const plan = planToday(sentences, progress, today, settings.dailyNew)

  const more = moreSentences(sentences, progress)

  const start = (chosen: TodayPlan) => open(buildSteps(chosen), true)
  const startMore = () => start({ ...plan, fresh: more })
  const practise = (chosen: number) => open(buildPractice(sentences, progress, chosen), false)

  /** canContinue: offer more new sentences at the end. */
  function open(steps: Step[], canContinue: boolean) {
    unlockAudio()
    // Ask the browser not to clear the saved progress when space runs low.
    void navigator.storage?.persist?.().catch(() => {})
    setSession((current) => ({ key: (current?.key ?? 0) + 1, steps, canContinue }))
  }

  if (session) {
    return (
      <Session
        key={session.key}
        initialSteps={session.steps}
        moreCount={session.canContinue ? more.length : 0}
        speechCheck={settings.speechCheck}
        sentences={byId}
        onAttempt={recordAttempt}
        onLearned={learned}
        onRecalled={recalled}
        onMore={startMore}
        onClose={() => {
          stopAudio()
          setSession(null)
        }}
      />
    )
  }

  return (
    <div className="shell">
      {tab === 'home' && (
        <Home
          plan={plan}
          block={block}
          learnedAnything={progress.size > 0}
          moreCount={more.length}
          onStart={() => start(plan)}
          onMore={startMore}
        />
      )}
      {tab === 'blocks' && <Blocks blocks={learnedBlocks(sentences, progress)} onPractise={practise} />}
      {tab === 'stats' && (
        <Stats
          learned={progress.size}
          total={sentences.length}
          due={plan.reviews.length + plan.unchecked.length}
          streak={streak(days, today)}
        />
      )}
      {tab === 'settings' && <Settings settings={settings} account={account} onChange={changeSettings} />}
      <nav className="tabs" aria-label="Main">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
