#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MODEL = 'eleven_v4'
const VOICE_LOUDNESS = 'loudnorm=I=-16:TP=-1.5'

/** Seconds at which each spoken word starts. Audio tags like [warmly] are performed, not said, so they are left out. */
export function spokenWords({ characters, character_start_times_seconds: starts }) {
  const words = []
  let inTag = false
  let current = null
  characters.forEach((character, i) => {
    if (character === '[') inTag = true
    if (inTag || /\s/.test(character)) current = null
    else if (current) current.word += character
    else words.push((current = { word: character, at: starts[i] }))
    if (character === ']') inTag = false
  })
  return words
}

async function speak(text, { voiceId, language, previous, next }) {
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model_id: MODEL, language_code: language, previous_text: previous, next_text: next }),
  })
  if (!response.ok) throw new Error(`ElevenLabs answered ${response.status}: ${await response.text()}`)
  return response.json()
}

function saveLeveled(audio, file) {
  const { status, stderr } = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', '-', '-af', VOICE_LOUDNESS, '-ar', '44100', '-b:a', '128k', file], { input: audio })
  if (status !== 0) throw new Error(`ffmpeg couldn't write ${file}: ${stderr}`)
}

async function narrate(film, voiceId, language) {
  const lines = JSON.parse(readFileSync(join(film, 'src/narration.json'), 'utf8'))
  const timingFile = join(film, 'src/voice.json')
  const before = existsSync(timingFile) ? JSON.parse(readFileSync(timingFile, 'utf8')) : []
  mkdirSync(join(film, 'public/voice'), { recursive: true })

  const timing = []
  const saveTiming = () => writeFileSync(timingFile, JSON.stringify([...timing, ...before.slice(timing.length)], null, 2))
  for (const [i, text] of lines.entries()) {
    const src = `voice/${i}.mp3`
    const file = join(film, 'public', src)
    const isCurrent = before[i]?.text === text && before[i].voiceId === voiceId && existsSync(file)
    if (isCurrent) timing.push(before[i])
    else {
      const { audio_base64, alignment } = await speak(text, { voiceId, language, previous: lines[i - 1], next: lines[i + 1] })
      saveLeveled(Buffer.from(audio_base64, 'base64'), file)
      timing.push({ text, voiceId, src, seconds: alignment.character_end_times_seconds.at(-1), words: spokenWords(alignment) })
      saveTiming()
    }
    console.log(`${isCurrent ? 'kept' : 'spoke'} ${src}  ${timing[i].seconds.toFixed(1)} s  ${text}`)
  }
  for (const { src } of before.slice(lines.length)) rmSync(join(film, 'public', src), { force: true })
  before.length = 0
  saveTiming()
}

if (import.meta.main) {
  const [film, voiceId, language] = process.argv.slice(2)
  if (!film || !voiceId || !language) {
    console.error('usage: narrate.mjs <film folder> <voiceId> <language>')
    process.exit(64)
  }
  if (!process.env.ELEVENLABS_API_KEY) {
    console.error('ELEVENLABS_API_KEY is not set')
    process.exit(1)
  }
  await narrate(film, voiceId, language)
}
