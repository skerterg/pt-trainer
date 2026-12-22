// Makes the missing MP3s for data/sentences.json with an Azure pt-PT neural voice.
//
//   npm run audio                      make every missing file
//   npm run audio -- --dry-run         only list what is missing
//   npm run audio -- --force 12,32     remake these sentences, for example after a correction
//
// Reads AZURE_SPEECH_KEY and AZURE_SPEECH_REGION from the environment or from .env.
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEFAULT_VOICE = 'pt-PT-RaquelNeural'
// The free tier allows 20 requests a minute.
const PAUSE_MS = 3_100
const MAX_TRIES = 5

const SPEEDS = [
  { suffix: '', rate: null },
  { suffix: '-slow', rate: '-25%' }, // 0.75x
]

export function buildSsml(text, voice, rate) {
  const escaped = text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
  const content = rate ? `<prosody rate="${rate}">${escaped}</prosody>` : escaped
  return (
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-PT">' +
    `<voice name="${voice}">${content}</voice></speak>`
  )
}

/** Stops before any request if the sentence file could produce wrong or overwritten audio. */
export function checkSentences(sentences) {
  const ids = new Set()
  for (const { id, pt } of sentences) {
    if (!Number.isInteger(id) || id < 1) throw new Error(`Invalid sentence id: ${id}`)
    if (ids.has(id)) throw new Error(`Sentence id ${id} is used twice`)
    if (typeof pt !== 'string' || !pt.trim()) throw new Error(`Sentence ${id} has no Portuguese text`)
    ids.add(id)
  }
}

export async function listJobs(sentences, outDir, force = new Set()) {
  const jobs = []
  for (const { id, pt } of sentences) {
    for (const { suffix, rate } of SPEEDS) {
      const name = `${String(id).padStart(4, '0')}${suffix}.mp3`
      const file = path.join(outDir, name)
      const exists = await access(file).then(() => true, () => false)
      if (!exists || force.has(id)) jobs.push({ name, file, text: pt, rate })
    }
  }
  return jobs
}

async function synthesize(ssml, { key, region, fetch, wait }) {
  for (let attempt = 1; ; attempt++) {
    let problem
    let retryAfter = 0
    try {
      const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
          'User-Agent': 'pt-trainer',
        },
        body: ssml,
      })
      if (response.ok) {
        const audio = Buffer.from(await response.arrayBuffer())
        if (audio.length > 0) return audio
        problem = 'Azure returned an empty file'
      } else {
        const detail = (await response.text()).trim().slice(0, 300)
        problem = `Azure answered ${response.status} ${response.statusText} ${detail}`.trim()
        if (response.status === 401 || response.status === 403) {
          throw Object.assign(new Error(`${problem}\nCheck the key, and that it belongs to region "${region}".`), {
            fatal: true,
          })
        }
        if (response.status !== 429 && response.status < 500) {
          throw Object.assign(new Error(problem), { fatal: true })
        }
        retryAfter = Number(response.headers.get('retry-after')) || 0
      }
    } catch (error) {
      if (error.fatal) throw error
      problem = `Could not reach Azure: ${error.cause?.message ?? error.message}`
    }
    if (attempt === MAX_TRIES) throw new Error(problem)
    await wait(Math.max(retryAfter * 1000, 5_000 * attempt))
  }
}

export async function generate(jobs, { voice, key, region, fetch = globalThis.fetch, wait = sleep, log = console.log }) {
  for (const [index, job] of jobs.entries()) {
    if (index > 0) await wait(PAUSE_MS)
    const audio = await synthesize(buildSsml(job.text, voice, job.rate), { key, region, fetch, wait })
    // Rename at the end, so an interrupted run never leaves a half-written MP3 that looks finished.
    await mkdir(path.dirname(job.file), { recursive: true })
    await writeFile(`${job.file}.tmp`, audio)
    await rename(`${job.file}.tmp`, job.file)
    log(`${index + 1}/${jobs.length} ${job.name}`)
  }
}

async function main() {
  const { values } = parseArgs({
    options: { 'dry-run': { type: 'boolean', default: false }, force: { type: 'string', default: '' } },
  })
  try {
    process.loadEnvFile(path.join(ROOT, '.env'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }

  const sentences = JSON.parse(await readFile(path.join(ROOT, 'data/sentences.json'), 'utf8'))
  checkSentences(sentences)

  const known = new Set(sentences.map((sentence) => sentence.id))
  const force = new Set(values.force.split(',').filter((item) => item.trim()).map(Number))
  for (const id of force) if (!known.has(id)) throw new Error(`--force: there is no sentence ${id}`)

  const jobs = await listJobs(sentences, path.join(ROOT, 'public/audio'), force)
  const characters = jobs.reduce((sum, job) => sum + job.text.length, 0)
  console.log(`${jobs.length} files to make, ${characters} characters of text.`)
  if (values['dry-run']) {
    for (const job of jobs) console.log(`${job.name}  ${job.text}`)
    return
  }
  if (jobs.length === 0) return

  const key = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION
  if (!key || !region) throw new Error('Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION. See .env.example.')
  if (!/^[a-z0-9]+$/.test(region)) throw new Error('AZURE_SPEECH_REGION should look like "westeurope".')
  const voice = process.env.AZURE_SPEECH_VOICE || DEFAULT_VOICE
  if (!voice.startsWith('pt-PT-')) throw new Error(`${voice} is not a European Portuguese (pt-PT) voice.`)

  console.log(`About ${Math.ceil((jobs.length * PAUSE_MS) / 60_000)} minutes at the free tier's speed limit.`)
  await generate(jobs, { voice, key, region })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
