import { expect, test } from "vitest";
import { templeStones } from "./temple";

test.each([[48, 27], [32, 18]])("a temple for a %i by %i screen fits the tiles of nine films and leaves the doorway clear", (width, height) => {
  const limit = width * height * 9;
  const stones = templeStones(width, height, limit);
  expect(stones.length).toBeGreaterThan(limit * 0.6);
  expect(stones.length).toBeLessThanOrEqual(limit);
  expect(stones.filter(([x, y]) => Math.abs(x) <= width / 2 && y >= 0 && y < height)).toEqual([]);
});
