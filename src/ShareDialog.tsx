import { useMutation, useQuery } from "convex/react";
import { type FormEvent, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Doc, Id } from "../convex/_generated/dataModel";
import { Dialog } from "./ui";

export function ShareDialog({ event, onClose }: { event: Doc<"events">; onClose: () => void }) {
  const admins = useQuery(api.admins.others);
  const share = useMutation(api.events.share);
  const [failed, setFailed] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const sharedWith = new FormData(e.currentTarget).getAll("admin") as Id<"users">[];
    share({ eventId: event._id, sharedWith }).then(onClose, () => setFailed(true));
  };
  return (
    <Dialog title="Share this hackathon" onClose={onClose}>
      <form onSubmit={submit}>
        <p>
          {event.host
            ? "The admins you pick can edit it, comment and choose the winner. Only you can share or delete it."
            : "Every admin can open this hackathon. Once you save, you become its host and only the admins you pick can open it."}
        </p>
        {admins?.length === 0 && <p>There are no other admins yet. The README says how to create one.</p>}
        {admins?.map(({ _id, name }) => (
          <label key={_id} className="check">
            <input type="checkbox" name="admin" value={_id} defaultChecked={!event.host || event.sharedWith?.includes(_id)} />
            {name}
          </label>
        ))}
        {failed && <p role="alert" className="error">That didn't save. Try again.</p>}
        <div className="row end">
          <button type="button" className="quiet" onClick={onClose}>Cancel</button>
          <button disabled={!admins}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}
