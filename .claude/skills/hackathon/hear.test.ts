import { expect, test } from "vitest";
import { soundsAlike } from "./hear.mjs";

test("flags a misread word but not accents, case, punctuation or spacing", () => {
  expect(soundsAlike("¿Ventilo, en Coyhaique?", "ventilo en coyhaique")).toBe(true);
  expect(soundsAlike("la guagua duerme", "La gua gua duerme.")).toBe(true);
  expect(soundsAlike("Ventilo en Coyhaique", "Ventilo en Coyaque")).toBe(false);
});
