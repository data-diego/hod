import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { VOICES, voiceOf } from "../convex/voices";
import { Comments } from "./Comments";
import { EditableMarkdown, EditableText } from "./Editable";
import { stageHref } from "./links";
import { Loading } from "./Loading";
import { ShareDialog } from "./ShareDialog";
import { ConfirmDialog, CopyCommand, Dialog, FormDialog, IconButton, PHASES, teamColor, TRASH } from "./ui";

type EventData = NonNullable<FunctionReturnType<typeof api.events.get>>;
type Team = EventData["teams"][number];
type Open = { kind: "removeEvent" | "addTeam" | "start" | "share" } | { kind: "editTeam" | "removeTeam" | "comments"; team: Team };

const PENCIL = "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4";
const LANGUAGES = Object.entries(Object.groupBy(VOICES, (v) => v.language));
const languageName = new Intl.DisplayNames("en", { type: "language" });

function currentPhase({ event, teams }: EventData) {
  if (event.winner) return 3;
  if (teams.some((t) => t.status === "building" && !t.entry)) return 1;
  return teams.some((t) => t.entry) ? 2 : 0;
}

export function EventPage({ slug }: { slug: string }) {
  const data = useQuery(api.events.get, { slug });
  const update = useMutation(api.events.update);
  const comments = useQuery(api.comments.list, data ? { eventId: data.event._id } : "skip") ?? [];
  const [open, setOpen] = useState<Open | null>(null);
  if (data === undefined) return <Loading />;
  if (data === null) return <p className="empty">This hackathon doesn't exist. <a href="/dashboard">Back</a></p>;

  const { event, teams, hosting } = data;
  const eventId = event._id;
  const phase = currentPhase(data);
  const hasFilms = teams.some((t) => t.entry);
  const canStart = phase !== 1 && teams.some((t) => !t.entry);
  const winnerIndex = teams.findIndex((t) => t._id === event.winner?.teamId);
  const winner = teams[winnerIndex];

  return (
    <>
      <section className="masthead sky">
        <h1><EditableText value={event.title} label="Hackathon name" onSave={(title) => update({ eventId, title })} /></h1>
        <div className="row">
          {!winner && hasFilms && <a className="button big light" href={`/${event.slug}/stage`}>Go to the stage</a>}
          {!winner && canStart && <button className={`big ${hasFilms ? "glass" : "light"}`} onClick={() => setOpen({ kind: "start" })}>Start building</button>}
          {hosting && <button className="big glass" onClick={() => setOpen({ kind: "share" })}>Share</button>}
        </div>
        <ol className="phases">
          {PHASES.map((name, i) => (
            <li key={name} className={i < phase ? "done" : i === phase ? "now" : ""} aria-current={i === phase ? "step" : undefined}>{name}</li>
          ))}
        </ol>
      </section>
      {winner && (
        <a className="winner" style={teamColor(winnerIndex)} href={stageHref(event.slug, teams, winner)}>
          <div>
            <span>Winner</span>
            <strong>{winner.name}</strong>
            <p>{event.winner?.why}</p>
          </div>
          <video src={`${winner.filmUrl}#t=1`} preload="metadata" muted playsInline />
        </a>
      )}

      <section>
        <h2 className="head">The challenge</h2>
        <EditableMarkdown value={event.brief} label="The challenge" placeholder="Write the challenge and its caveats" onSave={(brief) => update({ eventId, brief })} />
      </section>

      <section>
        <div className="row head">
          <h2>Teams</h2>
          <button className="quiet" onClick={() => setOpen({ kind: "addTeam" })}>Add team</button>
        </div>
        <ul className="teams">
          {teams.map((team, i) => <TeamCard key={team._id} team={team} index={i} won={team === winner} href={stageHref(event.slug, teams, team)} comments={comments.filter((c) => c.teamId === team._id).length} onComment={() => setOpen({ kind: "comments", team })} onEdit={() => setOpen({ kind: "editTeam", team })} onRemove={() => setOpen({ kind: "removeTeam", team })} />)}
        </ul>
      </section>

      <section>
        <h2 className="head">Comments</h2>
        <Comments eventId={eventId} />
      </section>

      {hosting && <button className="link leave" onClick={() => setOpen({ kind: "removeEvent" })}>Delete this hackathon</button>}
      {open && <EventDialog open={open} data={data} onClose={() => setOpen(null)} />}
    </>
  );
}

function TeamCard({ team, index, won, href, comments, onComment, onEdit, onRemove }: { team: Team; index: number; won: boolean; href: string; comments: number; onComment: () => void; onEdit: () => void; onRemove: () => void }) {
  const edit = useMutation(api.events.editTeam);
  const teamId = team._id;
  return (
    <li className="team" style={teamColor(index)}>
      {team.filmUrl ? (
        <a className="monitor" href={href} aria-label={`Watch ${team.name}`}>
          <video src={`${team.filmUrl}#t=1`} preload="metadata" muted playsInline />
          <span>{won ? "Winner" : "Watch"}</span>
        </a>
      ) : (
        <p className={`monitor ${team.status}`}>{team.progress ?? (team.status === "building" ? "Building" : "Waiting")}</p>
      )}
      <div className="name">
        <h3><EditableText value={team.name} label="Team name" onSave={(name) => edit({ teamId, name })} /></h3>
        {team.status === "waiting" && <IconButton label={`Edit ${team.name}`} icon={PENCIL} onClick={onEdit} />}
        <IconButton label={`Remove ${team.name}`} icon={TRASH} onClick={onRemove} />
      </div>
      <p><EditableText value={team.description} label={`What ${team.name} will build`} onSave={(description) => edit({ teamId, description })} /></p>
      <button className="link" aria-label={`Comments on ${team.name}: ${comments}`} onClick={onComment}>{comments === 0 ? "Comment" : comments === 1 ? "1 comment" : `${comments} comments`}</button>
    </li>
  );
}

function EventDialog({ open, data: { event, teams }, onClose }: { open: Open; data: EventData; onClose: () => void }) {
  const eventId = event._id;
  const remove = useMutation(api.events.remove);
  const update = useMutation(api.events.update);
  const addTeam = useMutation(api.events.addTeam);
  const editTeam = useMutation(api.events.editTeam);
  const deleteTeam = useMutation(api.events.deleteTeam);

  switch (open.kind) {
    case "start": {
      const left = teams.filter((t) => !t.entry).length;
      const voice = voiceOf(event);
      return (
        <Dialog title="Start building" onClose={onClose}>
          <div className="narrator">
            <label>
              Narrator
              <select value={voice.voiceId} onChange={(e) => void update({ eventId, voiceId: e.target.value })}>
                {LANGUAGES.map(([language, voices]) => (
                  <optgroup key={language} label={languageName.of(language)}>
                    {voices?.map((v) => <option key={v.voiceId} value={v.voiceId}>{v.name}, {v.accent}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <audio src={voice.preview} controls preload="none" aria-label={`Hear ${voice.name}`} />
          </div>
          <p>Run this in a terminal. It uses {left * 2} agents and your ElevenLabs credits.</p>
          <CopyCommand command={`cd ${__REPO__} && claude "/hackathon run ${eventId}"`} />
          <div className="row end"><button className="quiet" onClick={onClose}>Close</button></div>
        </Dialog>
      );
    }
    case "share":
      return <ShareDialog event={event} onClose={onClose} />;
    case "comments":
      return (
        <Dialog title={`Comments on ${open.team.name}`} onClose={onClose}>
          <Comments eventId={eventId} teamId={open.team._id} />
          <div className="row end"><button className="quiet" onClick={onClose}>Close</button></div>
        </Dialog>
      );
    case "addTeam":
      return (
        <FormDialog title="Add a team" action="Add team" onClose={onClose}
          onSubmit={({ name, description }) => addTeam({ eventId, name, description })}
          fields={[
            { name: "name", label: "Team name", required: true },
            { name: "description", label: "What they'll build", rows: 5, required: true },
          ]} />
      );
    case "editTeam":
      return (
        <FormDialog title={`Edit ${open.team.name}`} action="Save" onClose={onClose}
          onSubmit={({ name, description }) => editTeam({ teamId: open.team._id, name, description })}
          fields={[
            { name: "name", label: "Team name", required: true, value: open.team.name },
            { name: "description", label: "What they'll build", rows: 8, required: true, value: open.team.description },
          ]} />
      );
    case "removeTeam":
      return (
        <ConfirmDialog title={`Remove ${open.team.name}?`} action="Remove team" onClose={onClose}
          body="Its film, findings, notes and comments can't be recovered."
          onConfirm={() => deleteTeam({ teamId: open.team._id })} />
      );
    case "removeEvent":
      return (
        <ConfirmDialog title="Delete this hackathon?" action="Delete hackathon" onClose={onClose}
          body="Its teams, films, findings, notes and comments can't be recovered."
          onConfirm={async () => {
            await remove({ eventId });
            navigation.navigate("/dashboard");
          }} />
      );
  }
}
