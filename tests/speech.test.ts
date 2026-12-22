import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { joinPieces, listen } from '../src/lib/speech'

class FakeRecognition {
  static last: FakeRecognition
  lang = ''
  onresult: ((event: unknown) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  start = vi.fn()
  stop = vi.fn()
  abort = vi.fn()
  constructor() {
    FakeRecognition.last = this
  }
  say(...pieces: string[]) {
    this.onresult?.({ results: pieces.map((transcript) => [{ transcript }]) })
  }
}

const callbacks = () => ({ onInterim: vi.fn(), onDone: vi.fn(), onProblem: vi.fn() })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('joinPieces', () => {
  it('joins separate pieces and collapses repeated ones', () => {
    expect(joinPieces(['estou bem', ' obrigado'])).toBe('estou bem obrigado')
    expect(joinPieces(['estou', 'estou bem', 'Estou bem obrigado'])).toBe('Estou bem obrigado')
  })
})

describe('listen', () => {
  it('uses pt-PT and reports the last transcript once, at the end', () => {
    const cb = callbacks()
    listen(cb)
    const mic = FakeRecognition.last
    expect(mic.lang).toBe('pt-PT')
    mic.say('muito')
    mic.say('muito prazer')
    expect(cb.onDone).not.toHaveBeenCalled()
    mic.onend?.()
    mic.onend?.()
    expect(cb.onDone).toHaveBeenCalledExactlyOnceWith('muito prazer')
  })

  it.each([
    ['not-allowed', 'blocked'],
    ['no-speech', 'no-speech'],
  ])('turns the error %s into %s, not into a failed attempt', (error, problem) => {
    const cb = callbacks()
    listen(cb)
    FakeRecognition.last.onerror?.({ error })
    FakeRecognition.last.onend?.()
    expect(cb.onProblem).toHaveBeenCalledExactlyOnceWith(problem)
    expect(cb.onDone).not.toHaveBeenCalled()
  })

  it.each([
    [false, 'offline'],
    [true, 'no-service'],
  ])('explains a network error when navigator.onLine is %s', (onLine, problem) => {
    vi.stubGlobal('navigator', { onLine })
    const cb = callbacks()
    listen(cb)
    FakeRecognition.last.onerror?.({ error: 'network' })
    FakeRecognition.last.onend?.()
    expect(cb.onProblem).toHaveBeenCalledExactlyOnceWith(problem)
  })

  it('finishes even if the browser never reports the end', () => {
    const cb = callbacks()
    const session = listen(cb)
    FakeRecognition.last.say('muito prazer')
    session.stop()
    vi.advanceTimersByTime(3_000)
    expect(cb.onDone).toHaveBeenCalledExactlyOnceWith('muito prazer')
  })

  it('stays silent after cancel', () => {
    const cb = callbacks()
    listen(cb).cancel()
    FakeRecognition.last.onend?.()
    vi.advanceTimersByTime(60_000)
    expect(cb.onDone).not.toHaveBeenCalled()
    expect(cb.onProblem).not.toHaveBeenCalled()
  })

  it('reports a browser without speech recognition', () => {
    vi.stubGlobal('webkitSpeechRecognition', undefined)
    const cb = callbacks()
    listen(cb)
    expect(cb.onProblem).toHaveBeenCalledExactlyOnceWith('unsupported')
  })
})
