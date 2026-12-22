export type Speed = 'normal' | 'slow'
export type PlayResult = 'played' | 'blocked' | 'missing'

const CACHE = 'sentence-audio'
// A very short silent WAV, played on a tap so that iPhones allow autoplay afterwards.
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA=='

let player: HTMLAudioElement | null = null
let objectUrl: string | null = null
let request = 0

export function audioFile(id: number, speed: Speed): string {
  return `audio/${String(id).padStart(4, '0')}${speed === 'slow' ? '-slow' : ''}.mp3`
}

function getPlayer(): HTMLAudioElement {
  player ??= new Audio()
  return player
}

/** Call this from a tap, before the first automatic playback. */
export function unlockAudio(): void {
  const element = getPlayer()
  element.src = SILENCE
  element.play().catch(() => {})
}

/**
 * Reads a file from the offline cache, or downloads and caches it. Null if there is no such file.
 * With refresh, a cached file is also re-checked in the background, so a corrected recording
 * is heard from the next playback on.
 */
async function getAudio(file: string, refresh = false): Promise<Response | null> {
  const url = new URL(file, document.baseURI).href
  const cache = 'caches' in globalThis ? await caches.open(CACHE).catch(() => null) : null
  const cached = await cache?.match(url)
  if (cached) {
    if (refresh) void download(url, cache)
    return cached
  }
  return download(url, cache)
}

async function download(url: string, cache: Cache | null): Promise<Response | null> {
  try {
    const response = await fetch(url, { cache: 'no-cache' })
    // Some hosts answer a missing file with an HTML page and status 200.
    if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('audio/')) return null
    await cache?.put(url, response.clone()).catch(() => {})
    return response
  } catch {
    return null
  }
}

export async function play(id: number, speed: Speed): Promise<PlayResult> {
  stopAudio()
  const mine = request
  const response = await getAudio(audioFile(id, speed), true)
  if (!response) return 'missing'
  const blob = await response.blob()
  // Another playback or the microphone started while this one was loading.
  if (mine !== request) return 'played'

  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = URL.createObjectURL(blob)
  const element = getPlayer()
  element.src = objectUrl
  try {
    await element.play()
    return 'played'
  } catch (error) {
    // AbortError only means that something else interrupted the playback.
    return (error as DOMException).name === 'NotAllowedError' ? 'blocked' : 'played'
  }
}

export function stopAudio(): void {
  request++
  player?.pause()
}

/** Saves audio for offline use. Stops at the first gap: no connection, or audio not made yet. */
export async function saveForOffline(ids: readonly number[]): Promise<void> {
  for (const id of ids) {
    for (const speed of ['normal', 'slow'] as const) {
      if (!(await getAudio(audioFile(id, speed)))) return
    }
  }
}
