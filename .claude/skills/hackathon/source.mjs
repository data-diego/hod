#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, openAsBlob, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const LEFT_OUT = ['node_modules', 'film/out', '.DS_Store', '.env*']

function tar(...args) {
  const { status, stderr } = spawnSync('tar', args, { encoding: 'utf8' })
  if (status !== 0) throw new Error(`tar failed: ${stderr}`)
}

export const pack = (folder, archive) => tar('-czf', archive, ...LEFT_OUT.map((name) => `--exclude=${name}`), '-C', folder, '.')

/** Refuses a folder that already holds work. */
export function unpack(archive, folder) {
  if (existsSync(folder) && readdirSync(folder).length) throw new Error(`${folder} already has work in it`)
  mkdirSync(folder, { recursive: true })
  tar('-xzf', archive, '-C', folder)
}

async function save(folder, uploadUrl, archive) {
  pack(folder, archive)
  const response = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': 'application/gzip' }, body: await openAsBlob(archive) })
  if (!response.ok) throw new Error(`The upload answered ${response.status}: ${await response.text()}`)
  console.log((await response.json()).storageId)
}

async function restore(folder, sourceUrl, archive) {
  const response = await fetch(sourceUrl)
  if (!response.ok) throw new Error(`The download answered ${response.status}`)
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()))
  unpack(archive, folder)
}

if (import.meta.main) {
  const [command, folder, url] = process.argv.slice(2)
  const run = { save, restore }[command]
  if (!run || !folder || !url) {
    console.error('usage: node source.mjs save <team folder> <uploadUrl> | restore <team folder> <sourceUrl>')
    process.exit(64)
  }
  const temporary = mkdtempSync(join(tmpdir(), 'hackathon-source-'))
  try {
    await run(folder, url, join(temporary, 'source.tgz'))
  } finally {
    rmSync(temporary, { recursive: true })
  }
}
