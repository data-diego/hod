#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const ROOT = join(import.meta.dirname, "..");
const SIZE = { width: 1200, height: 630 };
const FRAMES_PER_SECOND = 30;
const OPENING_SECONDS = 3.2;
const FRAME_COUNT = Math.round((OPENING_SECONDS + 15.5) * FRAMES_PER_SECOND);
const BROWSERS = 4;

const [browserPath, ...stills] = process.argv.slice(2);
if (!browserPath) {
  console.error("usage: render.mjs <chrome-headless-shell> [frame…]\nWrites public/og.mp4 and public/og.jpg, or only the frames you name to og/out.");
  process.exit(64);
}

function openBrowser(profile) {
  const browser = spawn(browserPath, ["--headless", "--remote-debugging-port=0", "--hide-scrollbars", "--use-angle=metal", `--user-data-dir=${profile}`, "about:blank"]);
  return new Promise((resolve, reject) => {
    let log = "";
    browser.stderr.on("data", (chunk) => {
      log += chunk;
      const port = log.match(/ws:\/\/[^:]+:(\d+)/)?.[1];
      if (port) resolve({ browser, port });
    });
    browser.on("error", reject);
    browser.on("exit", () => reject(new Error(`The browser stopped: ${log}`)));
  });
}

async function openPage(port, url) {
  const [{ webSocketDebuggerUrl }] = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await once(socket, "open");
  const pending = new Map();
  let lastId = 0;
  socket.addEventListener("message", ({ data }) => {
    const { id, result, error } = JSON.parse(data);
    if (error) pending.get(id)?.reject(new Error(error.message));
    else pending.get(id)?.resolve(result);
    pending.delete(id);
  });
  const send = (method, params) => new Promise((resolve, reject) => {
    pending.set(++lastId, { resolve, reject });
    socket.send(JSON.stringify({ id: lastId, method, params }));
  });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  await send("Emulation.setDeviceMetricsOverride", { ...SIZE, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  while (!(await run("Boolean(window.ready)"))) await new Promise((done) => setTimeout(done, 100));
  await run("window.ready");
  let next = 0;
  return async (frame) => {
    await run(`window.draw(${next}, ${frame})`);
    next = frame + 1;
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    return Buffer.from(data, "base64");
  };
}

async function shootFrames(url, frames, folder) {
  const profile = mkdtempSync(join(tmpdir(), "og-"));
  const { browser, port } = await openBrowser(profile);
  try {
    const shoot = await openPage(port, url);
    for (const frame of frames) writeFileSync(join(folder, `${String(frame).padStart(3, "0")}.png`), await shoot(frame));
  } finally {
    browser.removeAllListeners("exit");
    const closed = once(browser, "exit");
    if (browser.exitCode === null && browser.kill()) await closed;
    rmSync(profile, { recursive: true, force: true });
  }
}

function ffmpeg(...options) {
  const { status } = spawnSync("ffmpeg", ["-y", "-v", "error", ...options.map(String)], { stdio: "inherit" });
  if (status !== 0) throw new Error(`ffmpeg couldn't write ${options.at(-1)}`);
}

function writePreview(folder) {
  ffmpeg("-i", join(folder, "000.png"), "-q:v", 3, join(ROOT, "public/og.jpg"));
  ffmpeg(
    "-framerate", FRAMES_PER_SECOND, "-i", join(folder, "%03d.png"), "-i", join(ROOT, "og/sound.mp3"),
    "-af", `adelay=${OPENING_SECONDS * 1000}:all=1`,
    "-c:v", "libx264", "-preset", "slow", "-crf", 27, "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
    join(ROOT, "public/og.mp4"),
  );
}

const folder = stills.length > 0 ? join(ROOT, "og/out") : mkdtempSync(join(tmpdir(), "og-frames-"));
mkdirSync(folder, { recursive: true });
const frames = stills.length > 0 ? stills.map(Number).sort((a, b) => a - b) : Array.from({ length: FRAME_COUNT }, (_, i) => i);
const share = Math.ceil(frames.length / BROWSERS);
const server = await createServer({ root: ROOT, logLevel: "error", server: { port: 0, host: "127.0.0.1" } });
await server.listen();
try {
  const url = `${server.resolvedUrls.local[0]}og/index.html`;
  const parts = Array.from({ length: Math.ceil(frames.length / share) }, (_, i) => frames.slice(i * share, (i + 1) * share));
  await Promise.all(parts.map((part) => shootFrames(url, part, folder)));
  if (stills.length === 0) writePreview(folder);
} finally {
  await server.close();
  if (stills.length === 0) rmSync(folder, { recursive: true, force: true });
}
