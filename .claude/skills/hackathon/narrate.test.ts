import { expect, test } from "vitest";
import { spokenWords } from "./narrate.mjs";

test("times each spoken word and leaves out the audio tags", () => {
  const text = "[warmly] Falta una firma. [short pause]¿Sí?";
  const characters = [...text];
  const words = spokenWords({ characters, character_start_times_seconds: characters.map((_, i) => i) });
  expect(words).toEqual([
    { word: "Falta", at: 9 },
    { word: "una", at: 15 },
    { word: "firma.", at: 19 },
    { word: "¿Sí?", at: 39 },
  ]);
});
