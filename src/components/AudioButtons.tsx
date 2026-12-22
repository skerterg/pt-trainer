import { useCallback, useEffect, useState } from 'react'
import { play, stopAudio, type Speed } from '../lib/audio'

interface Props {
  sentenceId: number
  /** Play once as soon as the buttons appear. */
  autoPlay?: boolean
  /** Called before playback, for example to stop the microphone. */
  onPlay?: () => void
}

export function AudioButtons({ sentenceId, autoPlay = false, onPlay }: Props) {
  const [missing, setMissing] = useState(false)

  const start = useCallback(
    async (speed: Speed) => {
      setMissing((await play(sentenceId, speed)) === 'missing')
    },
    [sentenceId],
  )

  useEffect(() => {
    if (autoPlay) void start('normal')
    return stopAudio
  }, [autoPlay, start])

  function tap(speed: Speed) {
    onPlay?.()
    void start(speed)
  }

  return (
    <div className="audio">
      <div className="audio-buttons">
        <button type="button" className="chip" onClick={() => tap('normal')}>
          <PlayIcon /> Listen
        </button>
        <button type="button" className="chip" onClick={() => tap('slow')}>
          <PlayIcon /> Slow
        </button>
      </div>
      {missing && <p className="audio-note">No recording available yet.</p>}
    </div>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.8v12.4a1 1 0 0 0 1.53.85l9.9-6.2a1 1 0 0 0 0-1.7l-9.9-6.2A1 1 0 0 0 8 5.8Z" />
    </svg>
  )
}
