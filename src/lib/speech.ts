/** Minimal types for the Web Speech API, which TypeScript does not fully cover. */
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>
}

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

type RecognitionConstructor = new () => Recognition

export type SpeechProblem = 'unsupported' | 'blocked' | 'no-mic' | 'offline' | 'no-service' | 'no-language' | 'no-speech' | 'other'

export interface Listening {
  /** Finish now and check what was heard so far. */
  stop(): void
  /** Throw the recording away. No callback runs after this. */
  cancel(): void
}

const MAX_LISTEN_MS = 15_000
const STOP_GRACE_MS = 3_000

function recognitionConstructor(): RecognitionConstructor | undefined {
  const scope = globalThis as unknown as Record<string, RecognitionConstructor | undefined>
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition
}

export function speechSupported(): boolean {
  return recognitionConstructor() !== undefined
}

/**
 * Joins result pieces into one transcript. Some Android versions repeat the
 * whole phrase so far in each new piece, so a piece that extends the text replaces it.
 */
export function joinPieces(pieces: readonly string[]): string {
  let text = ''
  for (const piece of pieces.map((value) => value.trim()).filter(Boolean)) {
    if (piece.toLowerCase().startsWith(text.toLowerCase())) text = piece
    else text = `${text} ${piece}`
  }
  return text
}

function toProblem(error: string): SpeechProblem {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'blocked'
    case 'audio-capture':
      return 'no-mic'
    case 'network':
      // Browsers also report this when online, if they cannot use their speech service.
      return navigator.onLine ? 'no-service' : 'offline'
    case 'language-not-supported':
      return 'no-language'
    case 'no-speech':
      return 'no-speech'
    default:
      return 'other'
  }
}

export function listen(callbacks: {
  onInterim(text: string): void
  onDone(transcript: string): void
  onProblem(problem: SpeechProblem): void
}): Listening {
  const Recognition = recognitionConstructor()
  if (!Recognition) {
    callbacks.onProblem('unsupported')
    return { stop() {}, cancel() {} }
  }

  const recognition = new Recognition()
  recognition.lang = 'pt-PT'
  recognition.continuous = false
  recognition.interimResults = true
  recognition.maxAlternatives = 1

  let transcript = ''
  let problem: SpeechProblem | null = null
  let finished = false
  let timer = setTimeout(stop, MAX_LISTEN_MS)

  function finish() {
    if (finished) return
    finished = true
    clearTimeout(timer)
    // Safari does not always mark a result as final, so whatever was heard last counts.
    if (transcript) callbacks.onDone(transcript)
    else callbacks.onProblem(problem ?? 'no-speech')
  }

  function stop() {
    if (finished) return
    clearTimeout(timer)
    // Some browsers never report the end after stop(), so do not wait forever.
    timer = setTimeout(() => {
      finish()
      recognition.abort()
    }, STOP_GRACE_MS)
    recognition.stop()
  }

  recognition.onresult = (event) => {
    if (finished) return
    transcript = joinPieces(Array.from(event.results, (result) => result[0]?.transcript ?? ''))
    callbacks.onInterim(transcript)
  }
  recognition.onerror = (event) => {
    problem = toProblem(event.error)
  }
  recognition.onend = finish

  try {
    recognition.start()
  } catch {
    problem = 'other'
    finish()
  }

  return {
    stop,
    cancel() {
      if (finished) return
      finished = true
      clearTimeout(timer)
      recognition.abort()
    },
  }
}
