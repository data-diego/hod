import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../convex/_generated/api";
import { FormDialog, teamColor } from "./ui";

export function EventList() {
  const events = useQuery(api.events.list);
  const create = useMutation(api.events.create);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <div className="masthead sky">
        <h1>Your hackathons</h1>
        <button className="light big" onClick={() => setCreating(true)}>Host a hackathon</button>
      </div>
      {events?.length === 0 && (
        <p className="empty">None yet. Host one, write the challenge and add its teams.</p>
      )}
      <ul className="events">
        {events?.map((event) => {
          const winner = event.teams.find((t) => t._id === event.winner?.teamId);
          const ready = event.teams.filter((t) => t.hasFilm).length;
          return (
            <li key={event._id}>
              <a className="tile" href={`/${event.slug}`}>
                <h2>{event.title}</h2>
                <p>{winner ? `${winner.name} won` : `${ready} of ${event.teams.length} films ready`}</p>
                <ul className="flags">
                  {event.teams.map((t, i) => <li key={t._id} className={t.status} style={teamColor(i)}>{t.name}</li>)}
                </ul>
              </a>
            </li>
          );
        })}
      </ul>
      {creating && (
        <FormDialog
          title="Host a hackathon"
          action="Create"
          onClose={() => setCreating(false)}
          onSubmit={async ({ title }) => {
            navigation.navigate(`/${await create({ title, brief: "" })}`);
          }}
          fields={[{ name: "title", label: "Name", required: true }]}
        />
      )}
    </>
  );
}
