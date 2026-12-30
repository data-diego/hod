#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const MODEL = 'openai/whisper-large-v3'

const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Ignores case, accents, punctuation and spacing, which a transcript never matches exactly. */
export const soundsAlike = (written, heard) => plain(written) === plain(heard)

async function transcribe(file, language) {
  const form = new FormData()
  form.append('file', new Blob([readFileSync(file)], { type: 'audio/mpeg' }), basename(file))
  form.append('model', MODEL)
  form.append('language', language)
  const response = await fetch('https://openrouter.ai/api/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
    body: form,
  })
  if (!response.ok) throw new Error(`OpenRouter answered ${response.status}: ${await response.text()}`)
  return (await response.json()).text.trim()
}

async function hear(film, language) {
  const lines = JSON.parse(readFileSync(join(film, 'src/voice.json'), 'utf8'))
  const transcripts = await Promise.all(lines.map(({ src }) => transcribe(join(film, 'public', src), language)))
  for (const [i, { words }] of lines.entries()) {
    const written = words.map(({ word }) => word).join(' ')
    const heard = transcripts[i]
    console.log(soundsAlike(written, heard) ? `same  ${i}` : `CHECK ${i}\n  written: ${written}\n  heard:   ${heard}`)
  }
}

if (import.meta.main) {
  const [film, language] = process.argv.slice(2)
  if (!film || !language || !existsSync(join(film, 'src/voice.json'))) {
    console.error('usage: hear.mjs <film folder> <language>, after narrate.mjs')
    process.exit(64)
  }
  if (!process.env.OPENROUTER_API_KEY) {
    console.error('OPENROUTER_API_KEY is not set')
    process.exit(1)
  }
  await hear(film, language)
}
