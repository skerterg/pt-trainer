import type { SpeechProblem } from '../lib/speech'
import type { SpeechCheck } from './useSpeechCheck'

const PROBLEMS: Record<SpeechProblem, string> = {
  unsupported: 'This browser can’t check speech. Say it aloud and judge it yourself, or try Chrome.',
  blocked: 'The microphone or speech recognition is blocked. Allow it in your browser settings, then try again.',
  'no-mic': 'No microphone was found.',
  offline: 'Checking speech needs an internet connection. You can judge it yourself for now.',
  'no-service':
    'This browser couldn’t reach its speech service. Try Google Chrome, and turn off any VPN. You can judge it yourself for now.',
  'no-language': 'This device can’t recognize European Portuguese. You can judge it yourself.',
  'no-speech': 'Nothing was heard. Tap and try again.',
  other: 'The microphone stopped unexpectedly. Tap and try again.',
}

export function MicButton({ speech, idleLabel }: { speech: SpeechCheck; idleLabel: string }) {
  const { state, start, stop } = speech
  const listening = state.status === 'listening'
  const unsupported = state.status === 'problem' && state.problem === 'unsupported'

  let hint = idleLabel
  if (state.status === 'listening') hint = state.interim || 'Listening… tap when you finish'
  else if (state.status === 'problem') hint = PROBLEMS[state.problem]
  else if (state.status === 'checked') hint = 'Tap to say it again'

  return (
    <div className="mic">
      {!unsupported && (
        <button
          type="button"
          className={listening ? 'mic-button is-listening' : 'mic-button'}
          onClick={listening ? stop : start}
          aria-label={listening ? 'Stop listening' : 'Start speaking'}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {listening ? (
              <rect x="7" y="7" width="10" height="10" rx="2" />
            ) : (
              <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6.5-3.5a1 1 0 1 0-2 0 4.5 4.5 0 0 1-9 0 1 1 0 1 0-2 0 6.5 6.5 0 0 0 5.5 6.42V20.5a1 1 0 1 0 2 0v-2.58a6.5 6.5 0 0 0 5.5-6.42Z" />
            )}
          </svg>
        </button>
      )}
      <p className={state.status === 'problem' ? 'mic-hint is-problem' : 'mic-hint'} role="status">
        {hint}
      </p>
    </div>
  )
}
