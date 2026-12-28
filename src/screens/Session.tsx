import { useState } from 'react'
import { LearnCard, type AttemptDetails } from '../components/LearnCard'
import { RecallCard } from '../components/RecallCard'
import { withRetry, type Phase, type Step } from '../lib/session'
import type { Mode, Sentence } from '../types'

const PHASES: Record<Phase, string> = {
  review: 'Review',
  learn: 'New sentence',
  check: 'Block check',
  retry: 'Try again',
  practice: 'Practice',
}

interface Props {
  initialSteps: Step[]
  speechCheck: boolean
  /** New sentences that could be learned right after this session. */
  moreCount: number
  sentences: ReadonlyMap<number, Sentence>
  onAttempt(sentenceId: number, mode: Mode, details: AttemptDetails): void
  onLearned(sentenceId: number): Promise<void>
  onRecalled(sentenceId: number, passed: boolean): Promise<void>
  onMore(): void
  onClose(): void
}

export function Session({
  initialSteps,
  speechCheck,
  moreCount,
  sentences,
  onAttempt,
  onLearned,
  onRecalled,
  onMore,
  onClose,
}: Props) {
  const [steps, setSteps] = useState(initialSteps)
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  const step = steps[index]
  const sentence = step && sentences.get(step.sentenceId)

  if (!step || !sentence) {
    const learned = initialSteps.filter((item) => item.phase === 'learn').length
    const recalled = new Set(steps.filter((item) => item.phase !== 'learn').map((item) => item.sentenceId)).size
    return (
      <main className="session is-finished">
        <div className="card-body">
          <p className="finish-word" lang="pt-PT">
            Muito bem!
          </p>
          <h1 className="prompt">Session finished</h1>
          <p className="muted">
            {learned > 0 && `${learned} new. `}
            {recalled} recalled.
          </p>
        </div>
        <div className="card-actions">
          {moreCount > 0 && (
            <button type="button" className="button is-primary" onClick={onMore}>
              Learn {moreCount} more
            </button>
          )}
          <button type="button" className={moreCount > 0 ? 'button' : 'button is-primary'} onClick={onClose}>
            Done
          </button>
        </div>
      </main>
    )
  }

  async function advance(save: () => Promise<void>, retry: boolean) {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      await save()
      if (retry) setSteps((current) => withRetry(current, step!.sentenceId))
      setIndex((current) => current + 1)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  const { sentenceId, phase } = step
  return (
    <main className="session">
      <header className="session-header">
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close session">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <progress value={index} max={steps.length} aria-label="Session progress" />
        <span className="session-count">
          {index + 1}/{steps.length}
        </span>
      </header>
      <p className="phase">{PHASES[phase]}</p>
      {error && (
        <p className="error" role="alert">
          Your progress could not be saved on this device. Check that storage is allowed, then try again.
        </p>
      )}
      {phase === 'learn' ? (
        <LearnCard
          key={index}
          sentence={sentence}
          speechCheck={speechCheck}
          busy={busy}
          onAttempt={(details) => onAttempt(sentenceId, 'learn', details)}
          onDone={() => void advance(() => onLearned(sentenceId), false)}
        />
      ) : (
        <RecallCard
          key={index}
          sentence={sentence}
          speechCheck={speechCheck}
          busy={busy}
          onAttempt={(details) => onAttempt(sentenceId, 'recall', details)}
          onDone={(passed) => void advance(() => onRecalled(sentenceId, passed), !passed)}
        />
      )}
    </main>
  )
}
