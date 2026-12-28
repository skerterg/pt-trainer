import { useState } from 'react'
import type { Attempt, Sentence } from '../types'
import { AudioButtons } from './AudioButtons'
import { DiffView } from './DiffView'
import { MicButton } from './MicButton'
import { useSpeechCheck } from './useSpeechCheck'

export type AttemptDetails = Omit<Attempt, 'sentenceId' | 'mode' | 'at'>

interface Props {
  sentence: Sentence
  speechCheck: boolean
  busy: boolean
  onAttempt(details: AttemptDetails): void
  onDone(): void
}

export function LearnCard({ sentence, speechCheck, busy, onAttempt, onDone }: Props) {
  const [overridden, setOverridden] = useState(false)
  const speech = useSpeechCheck(sentence, (transcript, result) => {
    setOverridden(false)
    onAttempt({ method: 'speech', transcript, score: result.score, passed: result.passed })
  })
  const checked = speech.state.status === 'checked' ? speech.state : null
  const failed = checked !== null && !checked.result.passed && !overridden

  function override() {
    if (!checked) return
    setOverridden(true)
    onAttempt({
      method: 'override',
      transcript: checked.transcript,
      score: checked.result.score,
      passed: true,
    })
  }

  return (
    <>
      <div className="card-body">
        <p className="prompt-secondary">{sentence.en}</p>
        <h1 className="portuguese" lang="pt-PT">
          {sentence.pt}
        </h1>
        <AudioButtons sentenceId={sentence.id} autoPlay onPlay={speech.cancel} />
        {checked && <DiffView result={checked.result} passed={!failed} />}
      </div>
      <div className="card-actions">
        {speechCheck ? (
          <MicButton speech={speech} idleLabel="Tap and repeat the sentence" />
        ) : (
          <p className="mic-hint">Listen, then repeat it aloud or in your head</p>
        )}
        {failed && (
          <button type="button" className="button is-quiet" onClick={override}>
            I said it right
          </button>
        )}
        <button
          type="button"
          className={!speechCheck || (checked && !failed) ? 'button is-primary' : 'button'}
          onClick={onDone}
          disabled={busy}
        >
          Next
        </button>
      </div>
    </>
  )
}
