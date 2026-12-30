import { useMutation, useQuery } from "convex/react";
import { useRef, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { Comments } from "./Comments";
import { stageHref, teamSlug } from "./links";
import { Loading } from "./Loading";
import { clock, CopyCommand, Dialog, FormDialog, IconButton, STAR, teamColor, TextForm, TRASH } from "./ui";

const SECONDS_ON_SCREEN = 6;
const EXPAND = "M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5";
const SCOUT = { headsUp: "Heads up", further: "Looking further" };

type Note = Doc<"notes">;
const label = (note: Note) => (note.kind === "judge" ? note.author : SCOUT[note.kind]);

export function Stage({ slug, teamSlug: wanted }: { slug: string; teamSlug?: string }) {
  const data = useQuery(api.events.get, { slug });
  const crown = useMutation(api.events.crown);
  const [crowning, setCrowning] = useState(false);
  if (data === undefined) return <Loading />;

  const teams = data?.teams ?? [];
  const index = teams.findIndex((t) => (wanted ? t._id === wanted || teamSlug(teams, t) === wanted : t.entry));
  const team = teams[index];
  if (!data || !team?.entry || !team.filmUrl)
    return <p className="empty">No film yet. <a href={`/${slug}`}>Back</a></p>;
  const won = data.event.winner?.teamId === team._id;

  return (
    <div className="stage" style={teamColor(index)}>
      <nav className="lineup" aria-label="Teams">
        <a className="back" href={`/${slug}`}>{data.event.title}</a>
        {teams.map((t, i) =>
          t.entry ? (
            <a key={t._id} href={stageHref(slug, teams, t)} style={teamColor(i)} aria-current={t === team ? "page" : undefined}>{t.name}</a>
          ) : (
            <span key={t._id}>{t.name}</span>
          ),
        )}
      </nav>
      <header className="billing">
        <div>
          <h1>{team.entry.name}</h1>
          <p>{team.entry.oneLiner}</p>
        </div>
        {won ? <b className="crowned">Winner</b> : <button className="big crown" onClick={() => setCrowning(true)}>Pick as winner</button>}
      </header>
      <Show key={team._id} eventId={data.event._id} teamId={team._id} name={team.entry.name} filmUrl={team.filmUrl} demoUrl={team.demoUrl} />
      {crowning && (
        <FormDialog title={`${team.name} wins`} action="Announce the winner" onClose={() => setCrowning(false)}
          onSubmit={async ({ why }) => {
            await crown({ teamId: team._id, why });
            navigation.navigate(`/${slug}`);
          }}
          fields={[{ name: "why", label: "What won you over?", rows: 4, required: true }]} />
      )}
    </div>
  );
}

function Show(props: { eventId: Id<"events">; teamId: Id<"teams">; name: string; filmUrl: string; demoUrl: string | null }) {
  const { eventId, teamId, name, filmUrl, demoUrl } = props;
  const notes = useQuery(api.notes.list, { teamId }) ?? [];
  const video = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [showScouts, setShowScouts] = useState(true);
  const [showDemo, setShowDemo] = useState(false);
  const [asking, setAsking] = useState(false);

  const visible = notes.filter((n) => showScouts || n.kind === "judge").sort((a, b) => a.at - b.at);
  const threads = visible.filter((n) => !visible.some((p) => p._id === n.replyTo));
  const onScreen = threads.filter((n) => time >= n.at && time < n.at + SECONDS_ON_SCREEN);
  const seek = (at: number) => {
    if (video.current) video.current.currentTime = at;
  };
  const toggleDemo = () => {
    video.current?.pause();
    setShowDemo(!showDemo);
  };
  const toggleFullscreen = () =>
    void (document.fullscreenElement ? document.exitFullscreen() : screen.current?.requestFullscreen());

  return (
    <div className="show">
      <div>
        {showDemo && demoUrl && <iframe className="demo" title={`${name} demo`} src={demoUrl} sandbox="allow-scripts allow-forms" />}
        <div hidden={showDemo}>
          <div className="screen" ref={screen}>
            <video ref={video} src={filmUrl} controls playsInline
              controlsList={document.fullscreenEnabled ? "nofullscreen" : undefined}
              onDoubleClick={toggleFullscreen}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} />
            {document.fullscreenEnabled && <IconButton label="Full screen" icon={EXPAND} onClick={toggleFullscreen} />}
            <div className="overlay" aria-live="polite">
              {onScreen.map((n) => <p key={n._id} className={n.kind}><b>{label(n)}</b> {n.text}</p>)}
            </div>
          </div>
          <div className="marks">
            {duration > 0 && threads.map((n) => (
              <button key={n._id} className={n.kind} style={{ left: `${Math.min(100, (n.at / duration) * 100)}%` }}
                onClick={() => seek(n.at)} aria-label={`${label(n)} at ${clock(n.at)}`} title={n.text} />
            ))}
          </div>
        </div>
        {demoUrl && (
          <div className="row controls">
            <button className="quiet" onClick={toggleDemo}>{showDemo ? "Back to the film" : "Try the demo"}</button>
          </div>
        )}
        <Findings teamId={teamId} />
        <section>
          <h2 className="head">Comments</h2>
          <Comments eventId={eventId} teamId={teamId} />
        </section>
      </div>

      <aside>
        <div className="row">
          <h2>Notes</h2>
          <label className="check"><input type="checkbox" checked={showScouts} onChange={(e) => setShowScouts(e.target.checked)} /> Show scouts</label>
        </div>
        <NoteForm teamId={teamId} at={time} onStart={() => video.current?.pause()} />
        <ul className="notes">
          {threads.map((n) => (
            <li key={n._id} className={n.kind}>
              <NoteBody note={n} onSeek={seek} />
              {visible.filter((r) => r.replyTo === n._id).map((r) => (
                <div key={r._id} className={`reply ${r.kind}`}><NoteBody note={r} /></div>
              ))}
              <Reply note={n} />
            </li>
          ))}
        </ul>
        {notes.some((n) => n.kind === "judge") && <button className="quiet" onClick={() => setAsking(true)}>Ask the scouts to reply</button>}
      </aside>
      {asking && (
        <Dialog title="Ask the scouts to reply" onClose={() => setAsking(false)}>
          <p>Run this in a terminal.</p>
          <CopyCommand command={`cd ${__REPO__} && claude "/hackathon scout ${teamId}"`} />
          <div className="row end"><button className="quiet" onClick={() => setAsking(false)}>Close</button></div>
        </Dialog>
      )}
    </div>
  );
}

function Findings({ teamId }: { teamId: Id<"teams"> }) {
  const findings = useQuery(api.findings.list, { teamId }) ?? [];
  const star = useMutation(api.findings.star);
  const remove = useMutation(api.findings.remove);
  const [prompting, setPrompting] = useState(false);
  if (findings.length === 0) return null;

  return (
    <section className="findings">
      <div className="row head">
        <h2>Findings</h2>
        <button className="quiet" disabled={!findings.some((f) => f.important)} onClick={() => setPrompting(true)}>Write the PoC prompt</button>
      </div>
      <ul>
        {findings.map(({ _id: findingId, text, important }) => (
          <li key={findingId}>
            <p>{text}</p>
            <IconButton label="Important" icon={STAR} aria-pressed={important} onClick={() => void star({ findingId, important: !important })} />
            <IconButton label="Delete" icon={TRASH} onClick={() => void remove({ findingId })} />
          </li>
        ))}
      </ul>
      {prompting && (
        <Dialog title="Write the PoC prompt" onClose={() => setPrompting(false)}>
          <p>Run this in a terminal. It starts from the findings you starred.</p>
          <CopyCommand command={`cd ${__REPO__} && claude "/hackathon poc ${teamId}"`} />
          <div className="row end"><button className="quiet" onClick={() => setPrompting(false)}>Close</button></div>
        </Dialog>
      )}
    </section>
  );
}

function NoteBody({ note, onSeek }: { note: Note; onSeek?: (at: number) => void }) {
  const remove = useMutation(api.notes.remove);
  return (
    <>
      <div className="row">
        <b>{label(note)}</b>
        {onSeek && <button className="link" onClick={() => onSeek(note.at)}>{clock(note.at)}</button>}
        <button className="link" onClick={() => void remove({ noteId: note._id })}>Delete</button>
      </div>
      <p>{note.text}</p>
    </>
  );
}

function Reply({ note }: { note: Note }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button className="link" onClick={() => setOpen(true)}>Reply</button>;
  return <NoteForm teamId={note.teamId} at={note.at} replyTo={note._id} onDone={() => setOpen(false)} />;
}

function NoteForm(props: { teamId: Id<"teams">; at: number; replyTo?: Id<"notes">; onStart?: () => void; onDone?: () => void }) {
  const add = useMutation(api.notes.add);
  const { teamId, at, replyTo } = props;
  const submit = async (text: string) => {
    await add({ teamId, at, text, replyTo });
    props.onDone?.();
  };
  return (
    <TextForm label={replyTo ? "Reply" : `Note at ${clock(at)}`} action={replyTo ? "Reply" : "Add"} failed="That note didn't save. Try again."
      onSubmit={submit} onFocus={props.onStart} autoFocus={!!replyTo} />
  );
}
