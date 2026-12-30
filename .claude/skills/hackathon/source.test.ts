// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, test } from "vitest";
import { pack, unpack } from "./source.mjs";

const root = mkdtempSync(join(tmpdir(), "source-test-"));
afterEach(() => rmSync(root, { recursive: true }));

test("brings back all of a team's work, without renders, packages or keys, and never over existing work", () => {
  const write = (path: string) => {
    mkdirSync(dirname(join(root, "team", path)), { recursive: true });
    writeFileSync(join(root, "team", path), path);
  };
  ["film/src/Film.tsx", "film/public/voice/0.mp3", "film/out/main.mp4", "film/node_modules/react/index.js", "data/streets.json", "demo/.env.local"].forEach(write);
  const [archive, copy] = [join(root, "source.tgz"), join(root, "copy")];

  pack(join(root, "team"), archive);
  unpack(archive, copy);

  expect(readFileSync(join(copy, "film/public/voice/0.mp3"), "utf8")).toBe("film/public/voice/0.mp3");
  expect(existsSync(join(copy, "film/src/Film.tsx"))).toBe(true);
  expect(existsSync(join(copy, "data/streets.json"))).toBe(true);
  for (const path of ["film/out", "film/node_modules", "demo/.env.local"]) expect(existsSync(join(copy, path))).toBe(false);
  expect(() => unpack(archive, copy)).toThrow("already has work");
});
