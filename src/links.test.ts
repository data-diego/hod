import { expect, test } from "vitest";
import type { Id } from "../convex/_generated/dataModel";
import { teamSlug } from "./links";

test("team links use the name, or the id when the name is taken or has no letters", () => {
  const teams = ["Fila Única", "fila unica", "🎉"].map((name, i) => ({ _id: `id${i}` as Id<"teams">, name }));
  expect(teams.map((team) => teamSlug(teams, team))).toEqual(["fila-unica", "id1", "id2"]);
});
