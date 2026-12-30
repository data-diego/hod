import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import { useSignInWithUsernamePassword, useSignUpWithUsernamePassword } from "@convex-dev/auth/methods/username-password/react";
import { type FormEvent, useState } from "react";
import { api } from "../convex/_generated/api";
import { reasonOf } from "./ui";

const SIGN_IN_ERRORS: Record<string, string> = {
  RATE_LIMITED: "Too many attempts. Wait a minute and try again.",
};

const SIGN_UP_ERRORS: Record<string, string> = {
  USERNAME_TAKEN: "That email already has an account. Sign in instead.",
  USERNAME_TOO_LONG: "That email is too long.",
  PASSWORD_TOO_SHORT: `The password needs ${DEFAULT_MIN_PASSWORD_LENGTH} characters or more.`,
  PASSWORD_TOO_LONG: "That password is too long.",
  PASSWORD_HAS_SURROUNDING_WHITESPACE: "The password can't start or end with a space.",
  PASSWORD_TOO_COMMON: "Too many people use that password. Pick another.",
};

export function SignInForm() {
  const { signIn, pending: signingIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: signingUp } = useSignUpWithUsernamePassword(api.auth);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState("");
  const pending = signingIn || signingUp;

  const explain = (userError: { error: string; cause?: unknown }) => {
    if (userError.error === "OTHER_ERROR") return reasonOf(userError.cause, "Couldn't reach the server. Try again.");
    return isNew
      ? SIGN_UP_ERRORS[userError.error] ?? "That email has characters that aren't allowed."
      : SIGN_IN_ERRORS[userError.error] ?? "That email and password don't match.";
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const credentials = { username: String(form.get("email")).trim(), password: String(form.get("password")) };
    const result = await (isNew ? signUp(credentials) : signIn(credentials));
    if (result.status === "error") setError(explain(result.userError));
  };

  return (
    <form className="signin" onSubmit={submit}>
      {/* why: accounts from before emails sign in with a username, which type="email" refuses. */}
      <label>Email<input name="email" type={isNew ? "email" : "text"} inputMode="email" autoCapitalize="none" autoComplete="username" required autoFocus /></label>
      <label>
        Password
        <input name="password" type="password" autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? DEFAULT_MIN_PASSWORD_LENGTH : undefined} required />
        {isNew && <small>{DEFAULT_MIN_PASSWORD_LENGTH} characters or more. Keep it safe: you can't recover it yourself.</small>}
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      {isNew && <small>By signing up, you agree to the <a href="/terms" target="_blank">terms</a> and the <a href="/privacy" target="_blank">privacy page</a>.</small>}
      <button className="big" disabled={pending}>{isNew ? "Create account" : "Sign in"}</button>
      <button type="button" className="link" onClick={() => { setIsNew(!isNew); setError(""); }}>
        {isNew ? "I already have an account" : "Create an account"}
      </button>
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
