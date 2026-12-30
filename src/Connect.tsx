import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import "./connect.css";
import { CopyCommand } from "./ui";

// why: the skill and the agents call the tools by this name.
const SERVER = "hackathons";
const ADDRESS = `${location.origin}/mcp`;

const AGENTS: { name: string; add: string; signIn?: string }[] = [
  { name: "Claude Code", add: `claude mcp add -s user -t http ${SERVER} ${ADDRESS}`, signIn: `claude mcp login ${SERVER}` },
  { name: "Codex", add: `codex mcp add ${SERVER} --url ${ADDRESS}` },
];

const day = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

export function ConnectSteps() {
  const [chosen, setChosen] = useState(0);
  const { add, signIn } = AGENTS[chosen];
  return (
    <div className="connect">
      <div className="row" role="group" aria-label="Your agent">
        {AGENTS.map(({ name }, i) => <button key={name} aria-pressed={i === chosen} onClick={() => setChosen(i)}>{name}</button>)}
      </div>
      <ol>
        <li><h3>Add HoD</h3><CopyCommand key={add} command={add} /></li>
        <li><h3>Sign in</h3>{signIn && <CopyCommand key={signIn} command={signIn} />}<p>Your browser opens. Use the account an admin gave you, and let it in.</p></li>
        <li><h3>Ask for a hackathon</h3><CopyCommand command="Host a hackathon on making our clinic's waiting room less stressful" /></li>
      </ol>
    </div>
  );
}

export function ConnectPage() {
  const connections = useQuery(api.oauth.connections);
  const disconnect = useMutation(api.oauth.disconnect);
  return (
    <>
      <div className="masthead sky"><h1>Connect your agent</h1></div>
      <div className="connecting">
        <ConnectSteps />
        <section>
          <h2>Connected</h2>
          {connections?.length === 0 && <p>No agents yet. The ones you let in show up here.</p>}
          <ul>
            {connections?.map(({ _id: connectionId, _creationTime, clientName }) => (
              <li key={connectionId}>
                <p><b>{clientName}</b> since {day.format(_creationTime)}</p>
                <button className="quiet" aria-label={`Disconnect ${clientName}`} onClick={() => void disconnect({ connectionId })}>Disconnect</button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
