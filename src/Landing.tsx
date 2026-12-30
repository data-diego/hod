import { type CSSProperties, useRef, useState } from "react";
import { VOICES } from "../convex/voices";
import owl from "./art/owl.webp";
import poet from "./art/poet.webp";
import garden from "./art/still-garden.webp";
import lanterns from "./art/still-lanterns.webp";
import lotview from "./art/still-lotview.webp";
import model from "./art/still-model.webp";
import temple from "./art/temple.webp";
import "./landing.css";
import { SignInForm } from "./SignIn";
import { clock, Dialog, IconButton, Logo, PHASES, STAR, teamColor } from "./ui";

const TEAMS = [
  { name: "Lantern Row", still: lanterns, description: "Neighbours book a stall for one night, and the lot becomes a market.", progress: "Recording the narration" },
  { name: "Rain Room", still: garden, description: "A garden that drinks the storm water the block can't drain.", progress: "Animating the first storm" },
  { name: "Lotview", still: lotview, description: "Point your phone at a fence and see what could stand behind it.", progress: "Writing the script" },
  { name: "Paper Block", still: model, description: "A paper model on a library table, where each fold is a vote.", progress: "Checking how street names sound" },
];

const PHASE_ICONS = [
  "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.870M16 3.130a4 4 0 0 1 0 7.750",
  "M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8zM4 11l-.8-3.200 16-4 .8 3.200zM8 6.600l3 3.400M13 5.400l3 3.400",
  "M3 4h18v12H3zM12 16v4M8 20h8M10 7.500v5l4.500-2.500z",
  "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 5H3v2a4 4 0 0 0 4 4M17 5h4v2a4 4 0 0 1-4 4",
];

type SampleNote = { kind: "judge" | "headsUp" | "further"; author: string; at: number; text: string };

const LANTERN_NOTES: SampleNote[] = [
  { kind: "judge", author: "You", at: 14, text: "I'd go to this tonight. Who sweeps up after?" },
  { kind: "headsUp", author: "Heads up", at: 41, text: "The lot has no power. The film shows forty lamps." },
  { kind: "further", author: "Looking further", at: 72, text: "The same booking could run the empty shopfronts." },
];

const LOTVIEW_NOTES: SampleNote[] = [
  { kind: "headsUp", author: "Heads up", at: 12, text: "This needs a phone from the last few years. The challenge asked for any phone." },
  { kind: "judge", author: "You", at: 34, text: "Love that it starts at the fence, where people already stop." },
  { kind: "further", author: "Looking further", at: 58, text: "The city already publishes who owns each lot. The view could show it." },
  { kind: "headsUp", author: "Heads up", at: 81, text: "The film skips how a drawing gets approved." },
];

const FILM_SECONDS = 96;

const FINDINGS = [
  { text: "People decide at the fence, not at home.", step: "Start from the fence: a code on it opens the lot, with no app to install." },
  { text: "Most lots belong to the city, and the register is public.", step: "Read the owner of each lot from the public register." },
  { text: "Trees look better in the film than they will in year one.", step: "Show every lot in its first year and in its tenth." },
  { text: "Nobody asked for accounts.", step: "Let people leave an idea without signing up." },
];

const TOOLS = [
  { name: "Claude Code", role: "directs each team" },
  { name: "Remotion", role: "draws the frames" },
  { name: "ElevenLabs", role: "speaks the script" },
  { name: "OpenRouter", role: "checks the pronunciation" },
  { name: "Convex", role: "keeps the panel live" },
];

const REASONS = [
  { title: "Building is the easy part", text: "An agent will build whatever you ask for, including the wrong thing, and it will look finished. By then you have code to defend instead of a question to answer." },
  { title: "Agents can see now", text: "They draw a frame, look at it and fix it. That makes film a good first draft: you watch someone use the product, a voice tells you why it matters, and a weak idea shows within a minute." },
  { title: "You bring the brief", text: "Write the problem, the limits and what you know about the people in it. Each team pitches a different way through. If none is right, change the brief and send them in again." },
];

const REPOSITORY = "https://github.com/data-diego/hod";

export function Landing() {
  const [signingIn, setSigningIn] = useState(false);
  const signIn = () => setSigningIn(true);

  return (
    <div className="landing">
      <header className="hero">
        <div className="backdrop sky" aria-hidden="true">
          <img className="temple" src={temple} alt="" />
          <img className="temple right" src={temple} alt="" />
        </div>
        <nav className="top" aria-label="Main">
          <Logo />
          <div className="links">
            <a href="#-why">Why film</a>
            <a href="#-event">The event</a>
            <a href="#-films">Films</a>
            <a href="#-notes">Notes</a>
            <a href="#-findings">Findings</a>
            <a href={REPOSITORY}>GitHub</a>
          </div>
          <button className="light" onClick={signIn}>Sign in</button>
        </nav>
        <p className="kicker">Hackathon on Demand</p>
        <h1>Watch ten ideas before you build one</h1>
        <p className="lead">You write the brief. Teams of AI agents pitch their answers as short narrated films, while changing direction is still cheap.</p>
        <div className="row">
          <a className="button big light" href="/ventana.mp4">Watch a film <small>in Spanish</small></a>
          <a className="button big glass" href="#-why">Why film</a>
        </div>
        <EventTour />
      </header>

      <main>
        <section className="why" id="-why">
          <h2>Code is cheap, and so is slop</h2>
          <ol>
            {REASONS.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </section>

        <section className="tools" aria-label="What makes the films">
          <h2>What goes into each film</h2>
          <ul>
            {TOOLS.map(({ name, role }) => <li key={name}><strong>{name}</strong>{role}</li>)}
          </ul>
        </section>

        <section className="feature" id="-films">
          <figure>
            <img src={poet} alt="Engraving of an ancient poet in studio headphones, speaking into a microphone" loading="lazy" />
          </figure>
          <div>
            <h2>A description goes in, a narrated film comes out</h2>
            <p>Each team is one agent. It writes the script, animates it, records the voice and lists what it learned. You watch the pitches and pick the one worth building.</p>
            <Voices />
          </div>
        </section>

        <section className="feature flip" id="-notes">
          <div>
            <h2>Scouts watch the films beside you</h2>
            <p>They pin a note to the second it matters: a caveat the film skips, or an idea worth following. Pin your own, and ask them to answer.</p>
            <Screening still={lotview} alt="A hand holds a phone up to an empty lot. On its screen the lot is full of trees." notes={LOTVIEW_NOTES} />
          </div>
          <figure className="cutout"><img src={owl} alt="Engraving of an owl on a stack of film cans, looking through opera glasses" loading="lazy" /></figure>
        </section>

        <PoC />
      </main>

      <footer className="finale">
        <h2>Bring a brief and see what comes back</h2>
        <div className="row">
          <a className="button big light" href={REPOSITORY}>Run your own</a>
          <button className="big glass" onClick={signIn}>Sign in</button>
        </div>
        <p>HoD is open source. On this one, accounts come from an admin.</p>
        <div className="row">
          <Logo />
          <a href="/-/design">Design system</a>
        </div>
      </footer>

      {signingIn && <Dialog title="Sign in" onClose={() => setSigningIn(false)}><SignInForm /></Dialog>}
    </div>
  );
}

function EventTour() {
  const [phase, setPhase] = useState(2);
  return (
    <div className="tour" id="-event">
      <div className="phases" role="group" aria-label="Phases of a hackathon">
        {PHASES.map((name, i) => (
          <button key={name} aria-pressed={i === phase} onClick={() => setPhase(i)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={PHASE_ICONS[i]} /></svg>
            {name}
          </button>
        ))}
      </div>
      <div className="window">
        <strong className="bar">A second life for empty lots</strong>
        <div className="scene" key={phase} aria-live="polite">
          {phase === 0 && <TeamsScene />}
          {phase === 1 && <BuildingScene />}
          {phase === 2 && <DemoDayScene />}
          {phase === 3 && <WinnerScene />}
        </div>
      </div>
    </div>
  );
}

function TeamsScene() {
  return (
    <div className="split">
      <div className="brief">
        <h3>The challenge</h3>
        <p>There are lots on our streets that have been fenced for years. Show us what one could become by next summer.</p>
        <h3>Caveats</h3>
        <ul>
          <li>It works on any phone</li>
          <li>Neighbours can undo it</li>
          <li>No permit takes over a month</li>
        </ul>
      </div>
      <ul className="teams">
        {TEAMS.map(({ name, description }, i) => <li key={name} className="team" style={teamColor(i)}><h3>{name}</h3><p>{description}</p></li>)}
      </ul>
    </div>
  );
}

function BuildingScene() {
  return (
    <ul className="teams">
      {TEAMS.map(({ name, still, progress }, i) => (
        <li key={name} className="team" style={teamColor(i)}>
          {i === 0 ? <div className="monitor done"><img src={still} alt="" /><span>Film ready</span></div> : <p className="monitor building">{progress}</p>}
          <h3>{name}</h3>
        </li>
      ))}
    </ul>
  );
}

function DemoDayScene() {
  return (
    <>
      <ul className="flags">
        {TEAMS.map(({ name }, i) => <li key={name} style={teamColor(i)} className={i === 0 ? "" : "off"}>{name}</li>)}
      </ul>
      <Screening still={lanterns} alt="A night market lit by paper lanterns, on a lot between brick buildings" notes={LANTERN_NOTES} />
    </>
  );
}

function WinnerScene() {
  return (
    <div className="winner" style={teamColor(1)}>
      <div>
        <span>Winner</span>
        <strong>Rain Room</strong>
        <p>The only film where the lot is useful on a bad day.</p>
      </div>
      <img src={garden} alt="A rain garden with stepping stones in the middle of a city block" />
    </div>
  );
}

function Screening({ still, alt, notes }: { still: string; alt: string; notes: SampleNote[] }) {
  const [open, setOpen] = useState(1);
  const note = notes[open];
  return (
    <div className="screening">
      <div className="screen">
        <img src={still} alt={alt} />
        <div className="overlay" aria-live="polite"><p key={open} className={note.kind}><b>{note.author}</b> {note.text}</p></div>
      </div>
      <div className="track" style={{ "--played": `${(note.at / FILM_SECONDS) * 100}%` } as CSSProperties}>
        <span>{clock(note.at)}</span>
        <div className="marks">
          {notes.map((n, i) => (
            <button key={n.at} className={n.kind} style={{ left: `${(n.at / FILM_SECONDS) * 100}%` }} aria-pressed={i === open}
              aria-label={`${n.author} at ${clock(n.at)}`} onClick={() => setOpen(i)} />
          ))}
        </div>
        <span>{clock(FILM_SECONDS)}</span>
      </div>
    </div>
  );
}

function Voices() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState("");
  const toggle = (voiceId: string, preview: string) => {
    const player = audio.current!;
    if (playing === voiceId) return player.pause();
    player.src = preview;
    setPlaying(voiceId);
    player.play().catch(() => setPlaying((current) => (current === voiceId ? "" : current)));
  };
  return (
    <div className="voices" role="group" aria-label="Hear the narrators">
      {VOICES.map(({ voiceId, name, accent, preview }) => (
        <button key={voiceId} className="quiet" aria-pressed={playing === voiceId} onClick={() => toggle(voiceId, preview)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing === voiceId ? "M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" : "M8 5v14l11-7z"} /></svg>
          {name}<small>{accent}</small>
        </button>
      ))}
      <audio ref={audio} preload="none" onPause={() => setPlaying("")} onEnded={() => setPlaying("")} />
    </div>
  );
}

function PoC() {
  const [starred, setStarred] = useState([0, 2]);
  const toggle = (i: number) => setStarred((all) => (all.includes(i) ? all.filter((n) => n !== i) : [...all, i].sort()));
  return (
    <section className="poc" id="-findings">
      <h2>Star what matters, and the prompt for the first build follows</h2>
      <div className="findings">
        <h3>What Lotview found</h3>
        <ul>
          {FINDINGS.map(({ text }, i) => (
            <li key={text}>
              <p>{text}</p>
              <IconButton label={`Important: ${text}`} icon={STAR} aria-pressed={starred.includes(i)} onClick={() => toggle(i)} />
            </li>
          ))}
        </ul>
      </div>
      <div className="paper" aria-live="polite">
        <h3>PoC prompt</h3>
        <p>Build a proof of concept of Lotview: see what an empty lot could become while standing in front of it.</p>
        {starred.length > 0 ? <ol>{starred.map((i) => <li key={i}>{FINDINGS[i].step}</li>)}</ol> : <p className="hint">Star a finding to add its first step.</p>}
      </div>
    </section>
  );
}
