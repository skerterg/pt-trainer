import { useCallback, useEffect, useRef, useState } from 'react'
import { stopAudio } from '../lib/audio'
import { matchTranscript, type MatchResult } from '../lib/matching'
import { listen, speechSupported, type Listening, type SpeechProblem } from '../lib/speech'
import type { Sentence } from '../types'

export type SpeechState =
  | { status: 'idle' }
  | { status: 'listening'; interim: string }
  | { status: 'checked'; transcript: string; result: MatchResult }
  | { status: 'problem'; problem: SpeechProblem }

export interface SpeechCheck {
  state: SpeechState
  start(): void
  stop(): void
  cancel(): void
}

/** Runs the microphone for one sentence. onChecked runs once per completed attempt. */
export function useSpeechCheck(
  sentence: Sentence,
  onChecked: (transcript: string, result: MatchResult) => void,
): SpeechCheck {
  const [state, setState] = useState<SpeechState>(() =>
    speechSupported() ? { status: 'idle' } : { status: 'problem', problem: 'unsupported' },
  )
  const listening = useRef<Listening | null>(null)
  const latestOnChecked = useRef(onChecked)
  latestOnChecked.current = onChecked

  useEffect(() => () => listening.current?.cancel(), [])

  const start = useCallback(() => {
    listening.current?.cancel()
    // Otherwise the microphone would hear the recording.
    stopAudio()
    setState({ status: 'listening', interim: '' })
    listening.current = listen({
      onInterim: (interim) => setState({ status: 'listening', interim }),
      onDone: (transcript) => {
        const result = matchTranscript(transcript, sentence.pt, sentence.alt)
        setState({ status: 'checked', transcript, result })
        latestOnChecked.current(transcript, result)
      },
      onProblem: (problem) => setState({ status: 'problem', problem }),
    })
  }, [sentence])

  const stop = useCallback(() => listening.current?.stop(), [])
  const cancel = useCallback(() => {
    listening.current?.cancel()
    setState((current) => (current.status === 'listening' ? { status: 'idle' } : current))
  }, [])

  return { state, start, stop, cancel }
}
