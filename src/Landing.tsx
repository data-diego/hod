import { type CSSProperties, useEffect, useRef, useState } from "react";
import { VOICES } from "../convex/voices";
import owl from "./art/owl.webp";
import poet from "./art/poet.webp";
import lotview from "./art/still-lotview.webp";
import ventana from "./art/still-ventana.webp";
import temple from "./art/temple.webp";
import { ConnectSteps } from "./Connect";
import "./landing.css";
import { SignInForm } from "./SignIn";
import { Story } from "./story/Story";
import { clock, Dialog, IconButton, Logo, STAR } from "./ui";

type SampleNote = { kind: "judge" | "headsUp" | "further"; author: string; at: number; text: string };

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

const NEEDS = [
  { name: "A big Claude or ChatGPT plan", role: "Each film takes two agents on a top model" },
  { name: "An ElevenLabs key", role: "It speaks the script" },
  { name: "An OpenRouter key", role: "It checks the pronunciation" },
  { name: "Your computer", role: "The films render there" },
];

const REASONS = [
  { title: "Building is the easy part", text: "An agent will build whatever you ask for, including the wrong thing, and it will look finished. By then you have code to defend instead of a question to answer." },
  { title: "Agents can see now", text: "They draw a frame, look at it and fix it. That makes film a good first draft: you watch someone use the product, a voice tells you why it matters, and a weak idea shows within a minute." },
  { title: "You bring the brief", text: "Write the problem, the limits and what you know about the people in it. Each team pitches a different way through. If none is right, change the brief and send them in again." },
];

export const REPOSITORY = "https://github.com/data-diego/hod";
const REPOSITORY_API = "https://api.github.com/repos/data-diego/hod";
const GITHUB_MARK = "M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z";
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function showSection(path: string, behavior?: ScrollBehavior) {
  document.getElementById(path.slice(1))?.scrollIntoView({ behavior });
}

export function Landing({ isSignedIn }: { isSignedIn: boolean }) {
  const [signingIn, setSigningIn] = useState(false);
  const enter = (look: string) => isSignedIn
    ? <a className={`button ${look}`} href="/dashboard">Your hackathons</a>
    : <button className={look} onClick={() => setSigningIn(true)}>Sign in</button>;

  useEffect(() => showSection(location.pathname, "instant"), []);
  useEffect(() => {
    if (signingIn && isSignedIn) navigation.navigate("/dashboard");
  }, [signingIn, isSignedIn]);

  return (
    <div className="landing">
      <header className="hero">
        <div className="backdrop sky" aria-hidden="true">
          <img className="temple" src={temple} alt="" />
          <img className="temple right" src={temple} alt="" />
        </div>
        <nav className="top" aria-label="Main">
          <Logo />
          <div className="row">
            <RepositoryLink />
            {enter("light")}
          </div>
        </nav>
        <h1>Watch ten ideas before you build one</h1>
        <p className="lead">You write the brief. Teams of AI agents answer with short narrated films, and you pick the one worth building.</p>
        <div className="row">
          <WatchFilm />
          <a className="button big glass" href="/agent">Connect your agent</a>
        </div>
      </header>

      <Story />

      <main>
        <section className="agent" id="agent">
          <div>
            <h2>It all runs in your agent</h2>
            <p>Connect Claude Code or Codex and sign in. Your agent writes the brief with you, sends in the teams and brings back their films. You watch and decide here.</p>
            <dl>
              {NEEDS.map(({ name, role }) => <div key={name}><dt>{name}</dt><dd>{role}</dd></div>)}
            </dl>
            <p>Any agent that speaks MCP can plan a hackathon. To make the films it also needs <a href={`${REPOSITORY}#get-the-film-kit`}>the film kit</a>, which so far has only run in Claude Code on a Mac.</p>
          </div>
          <ConnectSteps />
        </section>

        <section className="why" id="why">
          <h2>Code is cheap, and so is slop</h2>
          <ol>
            {REASONS.map(({ title, text }) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </section>

        <section className="feature" id="films">
          <figure>
            <img src={poet} alt="Engraving of an ancient poet in studio headphones, speaking into a microphone" loading="lazy" />
          </figure>
          <div>
            <h2>A description goes in, a narrated film comes out</h2>
            <p>Each team is one agent. It writes the script, animates it, records the voice and lists what it learned. You watch the pitches and pick the one worth building.</p>
            <Voices />
          </div>
        </section>

        <section className="feature flip" id="notes">
          <div>
            <h2>Scouts watch the films beside you</h2>
            <p>They pin a note to the second it matters: a caveat the film skips, or an idea worth following. Pin your own, and ask them to answer.</p>
            <p>Here they watch Lotview, an example pitch: hold your phone up to an empty lot and see what it could become.</p>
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
          {enter("big glass")}
        </div>
        <div className="base">
          <Logo />
          <nav aria-label="Footer">
            <a href={REPOSITORY}>GitHub</a>
            <a href="/terms">Terms</a>
            <a href="/privacy">Privacy</a>
          </nav>
        </div>
      </footer>

      {signingIn && <Dialog title="Sign in or create an account" onClose={() => setSigningIn(false)}><SignInForm /></Dialog>}
    </div>
  );
}

function RepositoryLink() {
  const [stars, setStars] = useState<number>();
  useEffect(() => {
    fetch(REPOSITORY_API)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`GitHub answered ${response.status}`))))
      .then(({ stargazers_count }: { stargazers_count: number }) => setStars(stargazers_count))
      .catch((error) => console.warn("The stars couldn't be loaded", error));
  }, []);
  return (
    <a className="button glass repository" href={REPOSITORY} aria-label={stars ? `GitHub, stars: ${stars}` : "GitHub"}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d={GITHUB_MARK} /></svg>
      {!!stars && <span>{compact.format(stars)}</span>}
    </a>
  );
}

function WatchFilm() {
  const viewer = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const open = () => {
    viewer.current!.showModal();
    // why: play() rejects if the viewer closes before the film loads. The controls still work.
    film.current!.play().catch(() => {});
  };
  return (
    <>
      <button className="big light" aria-haspopup="dialog" onClick={open}>Watch a film <small>in Spanish</small></button>
      <dialog ref={viewer} className="viewer" aria-label="Ventana, a film in Spanish" closedby="any" onClose={() => film.current!.pause()}>
        <div className="row">
          <h2>Ventana</h2>
          <small>1:38, in Spanish</small>
          <button className="glass" onClick={() => viewer.current!.close()}>Close <kbd>Esc</kbd></button>
        </div>
        <video ref={film} src="/ventana.mp4" poster={ventana} preload="none" controls playsInline />
      </dialog>
    </>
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
    <section className="poc" id="findings">
      <h2>Star what matters, and the prompt for the first build follows</h2>
      <div className="findings">
        <h3>What the Lotview team found</h3>
        <p>Lotview is the example film above, about seeing what an empty lot could become.</p>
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
