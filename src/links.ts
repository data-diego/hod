import type { Doc } from "../convex/_generated/dataModel";
import { slugify } from "../convex/slug";

type Team = Pick<Doc<"teams">, "_id" | "name">;

/** The team's id when its name has no slug or an earlier team already uses it. */
export function teamSlug(teams: Team[], team: Team) {
  const slug = slugify(team.name);
  const owner = teams.find((t) => slugify(t.name) === slug);
  return slug && owner?._id === team._id ? slug : team._id;
}

export const stageHref = (eventSlug: string, teams: Team[], team: Team) => `/${eventSlug}/stage/${teamSlug(teams, team)}`;
