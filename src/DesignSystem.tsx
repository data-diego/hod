import { type ReactNode, useState } from "react";
import lanterns from "./art/still-lanterns.webp";
import "./design.css";
import { Loading } from "./Loading";
import { ConfirmDialog, IconButton, Logo, PHASES, STAR, teamColor, TextForm, TRASH } from "./ui";

const PIGMENTS = [
  ["--sky", "Backdrops"],
  ["--sky-deep", "Large flat fields"],
  ["--night", "Dark ground, the stage"],
  ["--sand", "Light ground"],
  ["--stone", "Matches the engravings"],
  ["--basalt", "Text on sand and on teams"],
];
const ROLES = [
  ["--ground", "Page"],
  ["--tile", "Cards, dialogs, fields"],
  ["--ink", "Text and main buttons"],
  ["--soft", "Second-rank text"],
  ["--line", "Dividers"],
  ["--accent", "Focus, judges' notes"],
  ["--heads-up", "Heads up, errors, delete"],
  ["--further", "Looking further"],
];
const STEPS = [
  ["--step-6", "Page titles", "serif"],
  ["--step-5", "Small page titles", "serif"],
  ["--step-4", "Section titles", "serif"],
  ["--step-3", "Card titles, lead text", "serif"],
  ["--step-2", "Body and controls", "sans"],
  ["--step-1", "Dates, hints", "sans"],
];
const TEAM_NAMES = ["Terracotta", "Aegean", "Honey", "Wisteria", "Verdigris", "Rose", "Olive", "Limestone"];

export function DesignSystem() {
  const [starred, setStarred] = useState(true);
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <header className="top"><Logo /></header>
      <main className="specimens">
        <div className="masthead sky">
          <h1>Design system</h1>
          <p>Engraved stone under a clear sky. The tokens live in <code>src/tokens.css</code>, and the rules in <code>DESIGN.md</code>.</p>
        </div>

        <Specimen title="Pigments" note="Fixed colours. Use them only on artwork and flat fields."><Swatches tokens={PIGMENTS} /></Specimen>
        <Specimen title="Roles" note="These change with the viewer's theme. Reach for them first."><Swatches tokens={ROLES} /></Specimen>
        <Specimen title="Teams" note="A team keeps its colour everywhere: card, line-up, title on the stage. Text on it is always basalt.">
          <ul className="flags">{TEAM_NAMES.map((name, i) => <li key={name} style={teamColor(i)}>{name}</li>)}</ul>
        </Specimen>

        <Specimen title="Type" note="Newsreader for anything with a name. Geist for anything you read or press.">
          <ul className="steps">
            {STEPS.map(([token, use, family]) => (
              <li key={token}><small>{token}</small><span style={{ font: `var(${token})/1.1 var(--${family})` }}>{use}</span></li>
            ))}
          </ul>
        </Specimen>

        <Specimen title="Buttons" note="One main button per view. Light and glass belong on the sky.">
          <div className="row"><button>Main</button><button className="big">Main, big</button><button className="quiet">Quiet</button><button className="danger" onClick={() => setConfirming(true)}>Delete…</button><button className="link">Link</button><button disabled>Disabled</button></div>
          <div className="row sky pad"><button className="light">Light</button><button className="glass">Glass</button></div>
          <div className="row findings">
            <IconButton label="Important" icon={STAR} aria-pressed={starred} onClick={() => setStarred(!starred)} />
            <IconButton label="Delete" icon={TRASH} onClick={() => setConfirming(true)} />
          </div>
        </Specimen>

        <Specimen title="Fields" note="The label sits above. An error says what to do next.">
          <label>Team name<input name="sample" defaultValue="Lantern Row" /></label>
          <TextForm label="Write a comment" action="Comment" failed="That comment didn't save. Try again." onSubmit={async () => {}} />
        </Specimen>

        <Specimen title="Phases" note="Where a hackathon stands, always on the sky. A dot marks what is done.">
          <div className="sky pad"><ol className="phases">{PHASES.map((name, i) => <li key={name} className={i < 2 ? "done" : i === 2 ? "now" : ""}>{name}</li>)}</ol></div>
        </Specimen>

        <Specimen title="Team card" note="The monitor on top says what the team is doing, then becomes its film.">
          <ul className="teams">
            <li className="team" style={teamColor(3)}><p className="monitor">Waiting</p><h3>Paper Block</h3></li>
            <li className="team" style={teamColor(1)}><p className="monitor building">Animating the first storm</p><h3>Rain Room</h3></li>
            <li className="team" style={teamColor(0)}><a className="monitor" href="/design"><img src={lanterns} alt="" /><span>Watch</span></a><h3>Lantern Row</h3></li>
          </ul>
        </Specimen>

        <Specimen title="Loading" note="A brief becomes a temple while a page loads. It sits in the middle of the window.">
          <div className="waiting"><Loading /></div>
        </Specimen>

        <Specimen title="Notes" note="The colour says who is talking.">
          <ul className="notes tile">
            <li className="judge"><b>A judge</b><p>I'd go to this tonight.</p></li>
            <li className="headsUp"><b>Heads up</b><p>The lot has no power. The film shows forty lamps.</p></li>
            <li className="further"><b>Looking further</b><p>The same booking could run the empty shopfronts.</p></li>
          </ul>
        </Specimen>
      </main>
      {confirming && <ConfirmDialog title="Delete this sample?" body="Nothing is deleted here." action="Delete" onConfirm={async () => {}} onClose={() => setConfirming(false)} />}
    </>
  );
}

function Specimen({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <div><h2>{title}</h2><p>{note}</p></div>
      <div className="shown">{children}</div>
    </section>
  );
}

function Swatches({ tokens }: { tokens: string[][] }) {
  return (
    <ul className="swatches">
      {tokens.map(([token, use]) => <li key={token}><i style={{ background: `var(${token})` }} /><code>{token}</code><small>{use}</small></li>)}
    </ul>
  );
}
