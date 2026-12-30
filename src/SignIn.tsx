import { useSignInWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { type FormEvent, useState } from "react";
import { api } from "../convex/_generated/api";

const SIGN_IN_ERRORS: Record<string, string> = {
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
  OTHER_ERROR: "Couldn't reach the server. Try again.",
};

export function SignInForm({ onSignedIn }: { onSignedIn?: () => void }) {
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const result = await signIn({ username: String(form.get("username")), password: String(form.get("password")) });
    if (result.status === "error")
      setError(SIGN_IN_ERRORS[result.userError.error] ?? "That username and password don't match.");
    else onSignedIn?.();
  };

  return (
    <form className="signin" onSubmit={submit}>
      <label>Username<input name="username" autoComplete="username" required autoFocus /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="big" disabled={pending}>Sign in</button>
    </form>
  );
}

export function SignInPage() {
  return (
    <main className="gate sky">
      <div className="tile signin">
        <h1>Sign in to open this page</h1>
        <SignInForm />
      </div>
    </main>
  );
}
