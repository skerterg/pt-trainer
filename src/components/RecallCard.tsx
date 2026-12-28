import { useState } from 'react'
import type { Sentence } from '../types'
import { AudioButtons } from './AudioButtons'
import { DiffView } from './DiffView'
import type { AttemptDetails } from './LearnCard'
import { MicButton } from './MicButton'
import { useSpeechCheck } from './useSpeechCheck'

interface Props {
  sentence: Sentence
  speechCheck: boolean
  busy: boolean
  onAttempt(details: AttemptDetails): void
  onDone(passed: boolean): void
}

export function RecallCard({ sentence, speechCheck, busy, onAttempt, onDone }: Props) {
  const [gaveUp, setGaveUp] = useState(false)
  const speech = useSpeechCheck(sentence, (transcript, result) =>
    onAttempt({ method: 'speech', transcript, score: result.score, passed: result.passed }),
  )
  const checked = speech.state.status === 'checked' ? speech.state : null
  const revealed = checked !== null || gaveUp

  function showAnswer() {
    speech.cancel()
    setGaveUp(true)
  }

  function override() {
    if (!checked) return
    onAttempt({
      method: 'override',
      transcript: checked.transcript,
      score: checked.result.score,
      passed: true,
    })
    onDone(true)
  }

  function judge(passed: boolean) {
    onAttempt({ method: 'self', transcript: null, score: null, passed })
    onDone(passed)
  }

  return (
    <>
      <div className="card-body">
        {revealed ? (
          <>
            <p className="prompt-secondary">{sentence.en}</p>
            <h1 className="portuguese" lang="pt-PT">
              {sentence.pt}
            </h1>
            <AudioButtons sentenceId={sentence.id} autoPlay />
            {checked && <DiffView result={checked.result} passed={checked.result.passed} />}
          </>
        ) : (
          <>
            <p className="prompt-label">Say it in Portuguese</p>
            <h1 className="prompt">{sentence.en}</h1>
          </>
        )}
      </div>
      <div className="card-actions">
        {!revealed && (
          <>
            {speechCheck && <MicButton speech={speech} idleLabel="Tap and speak" />}
            <button type="button" className={speechCheck ? 'button' : 'button is-primary'} onClick={showAnswer}>
              Show answer
            </button>
          </>
        )}
        {checked && !checked.result.passed && (
          <button type="button" className="button is-quiet" onClick={override} disabled={busy}>
            I said it right
          </button>
        )}
        {checked && (
          <button
            type="button"
            className="button is-primary"
            onClick={() => onDone(checked.result.passed)}
            disabled={busy}
          >
            Next
          </button>
        )}
        {gaveUp && !checked && (
          <>
            <button type="button" className="button" onClick={() => judge(true)} disabled={busy}>
              {speechCheck ? 'I said it right' : 'I knew it'}
            </button>
            <button type="button" className="button" onClick={() => judge(false)} disabled={busy}>
              I didn’t know it
            </button>
          </>
        )}
      </div>
    </>
  )
}
