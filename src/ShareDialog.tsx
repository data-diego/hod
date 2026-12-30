import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Doc } from "../convex/_generated/dataModel";
import { Dialog, FormDialog } from "./ui";

export function ShareDialog({ event, onClose }: { event: Doc<"events">; onClose: () => void }) {
  const sharedWith = useQuery(api.events.sharedWith, { eventId: event._id });
  const share = useMutation(api.events.share);
  if (!sharedWith) return <Dialog title="Share this hackathon" onClose={onClose}><p>Loading…</p></Dialog>;
  return (
    <FormDialog title="Share this hackathon" action="Save" onClose={onClose}
      intro={event.host
        ? "The people you add can edit it, comment and choose the winner. Only you can share or delete it. Emails aren't verified, so check with them that the account is theirs."
        : "Every admin can open this hackathon. Once you save, you become its host and only the people you add can open it. Emails aren't verified, so check with them that the account is theirs."}
      onSubmit={({ emails }) => share({ eventId: event._id, emails: emails.split("\n").map((email) => email.trim()).filter(Boolean) })}
      fields={[{ name: "emails", label: "Emails of their accounts, one per line", rows: 4, value: sharedWith.join("\n") }]} />
  );
}
