export const meta = {
  name: 'hackathon-run',
  description: 'Each team makes a narrated film and lists its findings, then a scout annotates the film',
  phases: [
    { title: 'Teams', detail: 'script, voice, film, findings' },
    { title: 'Scouts', detail: 'pin notes to each film' },
  ],
}

const { root, eventId, challenge, voice, teams } = args

const RESULT = {
  type: 'object',
  properties: { submitted: { type: 'boolean' }, note: { type: 'string', description: 'What went wrong, or the product name' } },
  required: ['submitted', 'note'],
}

const build = team => agent(
  `You are team "${team.name}".
Your folder: ${root}/projects/${eventId}/${team.teamId}
Repo root: ${root}
teamId: ${team.teamId}
Narration language: ${voice.language}
Narration command: node ${root}/.claude/skills/hackathon/narrate.mjs ${root}/projects/${eventId}/${team.teamId}/film ${voice.voiceId} ${voice.language}

Your product:
${team.description}

The challenge, with the caveats you must meet:
${challenge}

If your folder already holds work, it is yours, from a run that was interrupted. Look at what is there and continue it to submission: keep its story, look, research and narration, and change them only to fix a fault. film/out/previous-run.md, if present, is the log of that run, with the facts and links it found; grep it for what you need. Its background jobs are gone.

submitted is true only if submit_entry succeeded.`,
  { label: `team: ${team.name}`, phase: 'Teams', agentType: 'hackathon-team', model: 'opus', schema: RESULT },
)

const scout = async (result, team) => {
  if (result?.submitted)
    await agent(`Scout the entry of teamId ${team.teamId} in eventId ${eventId}.`, { label: `scout: ${team.name}`, phase: 'Scouts', agentType: 'hackathon-scout', model: 'opus' })
  return { teamId: team.teamId, submitted: false, note: 'The team stopped before submitting', ...result }
}

return await pipeline(teams, build, scout)
