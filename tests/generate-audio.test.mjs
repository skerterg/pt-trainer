import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { buildSsml, checkSentences, generate, listJobs } from '../scripts/generate-audio.mjs'

const sentences = [{ id: 1, pt: 'Olá, como estás?' }, { id: 12, pt: 'Tu & eu' }]
let dir
const options = (fetch) => ({
  voice: 'pt-PT-RaquelNeural', key: 'k', region: 'westeurope', fetch, wait: vi.fn(async () => {}), log: () => {},
})

beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), 'audio-')) })
afterEach(() => rm(dir, { recursive: true }))

it('builds pt-PT SSML with a slow version and escaped text', () => {
  expect(buildSsml('Tu & eu', 'pt-PT-RaquelNeural', '-25%')).toContain(
    '<voice name="pt-PT-RaquelNeural"><prosody rate="-25%">Tu &amp; eu</prosody></voice>',
  )
  expect(buildSsml('Olá', 'pt-PT-RaquelNeural', null)).not.toContain('prosody')
})

it('lists only missing files, plus forced ones', async () => {
  await writeFile(path.join(dir, '0001.mp3'), 'x')
  const names = async (force) => (await listJobs(sentences, dir, force)).map((job) => job.name)
  expect(await names()).toEqual(['0001-slow.mp3', '0012.mp3', '0012-slow.mp3'])
  expect(await names(new Set([1]))).toContain('0001.mp3')
})

it('writes the audio, and has nothing left to do afterwards', async () => {
  const fetch = vi.fn(async () => new Response('mp3'))
  await generate(await listJobs(sentences, dir), options(fetch))
  expect((await readdir(dir)).sort()).toEqual(['0001-slow.mp3', '0001.mp3', '0012-slow.mp3', '0012.mp3'])
  expect(await readFile(path.join(dir, '0001.mp3'), 'utf8')).toBe('mp3')
  expect(await listJobs(sentences, dir)).toEqual([])
})

it('waits and retries when Azure is busy', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '20' } }))
    .mockResolvedValueOnce(new Response('mp3'))
  const opts = options(fetch)
  await generate((await listJobs(sentences, dir)).slice(0, 1), opts)
  expect(opts.wait).toHaveBeenCalledWith(20_000)
  expect(await readdir(dir)).toEqual(['0001.mp3'])
})

it('stops at once on a bad key and leaves no file', async () => {
  const fetch = vi.fn(async () => new Response('', { status: 401 }))
  await expect(generate(await listJobs(sentences, dir), options(fetch))).rejects.toThrow('Check the key')
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(await readdir(dir)).toEqual([])
})

it('rejects duplicate ids', () => {
  expect(() => checkSentences([sentences[0], sentences[0]])).toThrow('used twice')
})
