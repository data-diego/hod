import { useAction, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { type Authorization, isLoopback, readAuthorization, redirectWith } from "../convex/oauthClient";
import "./connect.css";
import { SignInForm } from "./SignIn";

export function Authorize({ isSignedIn }: { isSignedIn: boolean }) {
  const request = readAuthorization(new URLSearchParams(location.search), location.origin);
  return (
    <main className="gate sky">
      <div className="tile authorize">
        {!request && <><h1>This link isn't valid</h1><p>Start the sign-in again from your agent.</p></>}
        {request && !isSignedIn && <><h1>Sign in to connect {request.clientName}</h1><SignInForm /></>}
        {request && isSignedIn && <Consent request={request} />}
      </div>
    </main>
  );
}

function Consent({ request: { clientName, redirectUri, state } }: { request: Authorization }) {
  const me = useQuery(api.admins.me);
  const approve = useAction(api.oauth.approve);
  const [phase, setPhase] = useState<"asking" | "sending" | "failed">("asking");

  const allow = async () => {
    setPhase("sending");
    try {
      location.assign(await approve({ query: location.search }));
    } catch {
      setPhase("failed");
    }
  };
  const cancel = () => location.assign(redirectWith(redirectUri, { error: "access_denied", state, iss: location.origin }));

  return (
    <>
      <h1>Let {clientName} in?</h1>
      <p>It will see and change every hackathon you can open{me && <>, as <b>{me}</b></>}. You can disconnect it at any time.</p>
      {isLoopback(redirectUri)
        ? <p>It says it runs on this computer. Allow it only if you just started this.</p>
        : <p>You will go to <b>{new URL(redirectUri).host}</b>. Allow it only if you just started this there.</p>}
      {phase === "failed" && <p role="alert" className="error">That didn't work. Try again.</p>}
      <div className="row end">
        <button className="quiet" onClick={cancel}>Cancel</button>
        <button disabled={phase === "sending"} onClick={() => void allow()}>Allow</button>
      </div>
    </>
  );
}
