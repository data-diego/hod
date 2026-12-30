import { ConvexError } from "convex/values";
import { type ComponentProps, type CSSProperties, type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const TEAM_COLORS = ["#f29a72", "#86c4ee", "#f2c25c", "#b7afee", "#84cba6", "#eaa3bd", "#c8d170", "#d9b48c"];

export const teamColor = (index: number) => ({ "--team": TEAM_COLORS[index % TEAM_COLORS.length] }) as CSSProperties;

/** What the server said went wrong, or the fallback when it isn't meant for people. */
export const reasonOf = (error: unknown, fallback: string) => (error instanceof ConvexError ? String(error.data) : fallback);

export const PHASES = ["Teams", "Building", "Demo day", "Winner"];

export const STAR = "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z";
export const TRASH = "M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <a href={href} className="logo" aria-label="HoD, Hackathon on Demand">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 2 7.500V9.500h20V7.500zM4 11h3.500v6.500H4zM10.250 11h3.500v6.500h-3.500zM16.500 11H20v6.500h-3.500zM2 19h20v2.500H2z" /></svg>
      <span>HoD</span>
    </a>
  );
}

export function IconButton({ label, icon, ...props }: { label: string; icon: string } & ComponentProps<"button">) {
  return (
    <button className="tool" title={label} aria-label={label} {...props}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
    </button>
  );
}

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="command">
      <code>{command}</code>
      <button onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</button>
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

type Field = { name: string; label: string; rows?: number; required?: boolean; value?: string };

/** Calls onSubmit with the trimmed values, then onClose. Stays open and shows the message if onSubmit rejects. */
export function FormDialog(props: {
  title: string;
  intro?: string;
  fields: Field[];
  action: string;
  onSubmit: (values: Record<string, string>) => Promise<unknown>;
  onClose: () => void;
}) {
  const [error, setError] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const entries = [...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]);
    try {
      await props.onSubmit(Object.fromEntries(entries));
      props.onClose();
    } catch (error) {
      setError(reasonOf(error, "That didn't save. Check the fields and try again."));
    }
  };
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <form onSubmit={submit}>
        {props.intro && <p>{props.intro}</p>}
        {props.fields.map(({ name, label, rows, required, value }) => (
          <label key={name}>
            {label}
            {rows ? (
              <textarea name={name} rows={rows} required={required} defaultValue={value} />
            ) : (
              <input name={name} required={required} defaultValue={value} />
            )}
          </label>
        ))}
        {error && <p role="alert" className="error">{error}</p>}
        <div className="row end">
          <button type="button" className="quiet" onClick={props.onClose}>Cancel</button>
          <button>{props.action}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Clears itself after onSubmit resolves. Keeps the text and shows failed if it rejects. */
export function TextForm(props: {
  label: string;
  action: string;
  failed: string;
  onSubmit: (text: string) => Promise<unknown>;
  onFocus?: () => void;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await props.onSubmit(text);
      setText("");
      setError("");
    } catch {
      setError(props.failed);
    }
  };
  return (
    <form className="note-form" onSubmit={submit}>
      <input value={text} onChange={(e) => setText(e.target.value)} onFocus={props.onFocus} required autoFocus={props.autoFocus}
        aria-label={props.label} placeholder={props.label} />
      <button>{props.action}</button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}

export function ConfirmDialog(props: { title: string; body: string; action: string; onConfirm: () => Promise<unknown>; onClose: () => void }) {
  const [failed, setFailed] = useState(false);
  const confirm = () => props.onConfirm().then(props.onClose, () => setFailed(true));
  return (
    <Dialog title={props.title} onClose={props.onClose}>
      <p>{props.body}</p>
      {failed && <p role="alert" className="error">That didn't work. Try again.</p>}
      <div className="row end">
        <button className="quiet" onClick={props.onClose}>Cancel</button>
        <button className="danger" onClick={() => void confirm()}>{props.action}</button>
      </div>
    </Dialog>
  );
}
