import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { TextForm } from "./ui";

const written = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

/** Without a teamId, shows the comments on the hackathon as a whole. */
export function Comments({ eventId, teamId }: { eventId: Id<"events">; teamId?: Id<"teams"> }) {
  const comments = useQuery(api.comments.list, { eventId })?.filter((c) => c.teamId === teamId) ?? [];
  const add = useMutation(api.comments.add);
  const remove = useMutation(api.comments.remove);
  return (
    <div className="comments">
      <ul className="notes">
        {comments.map((c) => (
          <li key={c._id} className="judge">
            <div className="row">
              <b>{c.author}</b>
              <small>{written.format(c._creationTime)}</small>
              {c.mine && <button className="link" onClick={() => void remove({ commentId: c._id })}>Delete</button>}
            </div>
            <p>{c.text}</p>
          </li>
        ))}
      </ul>
      <TextForm label="Write a comment" action="Comment" failed="That comment didn't save. Try again."
        onSubmit={(text) => add({ eventId, teamId, text })} />
    </div>
  );
}
