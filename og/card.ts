import "@fontsource-variable/geist";
import "@fontsource-variable/newsreader/opsz.css";
import { MathUtils } from "three";
import { playStory } from "../src/story/scene";
import "../src/tokens.css";
import "./card.css";

declare global {
  interface Window {
    ready: Promise<void>;
    draw: (from: number, to: number) => Promise<void>;
  }
}

const FRAMES_PER_SECOND = 30;
const STORY_HEIGHT = 5.2;
const CAPTION_FADE = 0.3;
const TITLE = { from: 11.7, to: 12.9 };

const CAPTIONS = [
  { from: 0, to: 2.5, text: "It starts with one brief" },
  { from: 2.7, to: 6, text: "Ten teams answer with a film" },
  { from: 6.3, to: 9, text: "Weak ideas fall while they’re cheap" },
  { from: 9.2, to: 11.7, text: "Then you build one" },
];

const SCROLL: [second: number, share: number][] = [[0, 0.05], [2.2, 0.06], [4, 0.28], [6.3, 0.42], [8.6, 0.62], [9.2, 0.72], [11.7, 0.93], [16, 1]];

const { clamp, lerp, smootherstep } = MathUtils;
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const [card, section, canvas, caption] = [find(".card"), find("section"), find<HTMLCanvasElement>("canvas"), find(".caption")];

const paint = window.requestAnimationFrame.bind(window);
let waiting: FrameRequestCallback[] = [];
// why: the story runs on the film's clock, so every render gives the same frames however long each one takes.
window.requestAnimationFrame = (callback) => waiting.push(callback);
window.cancelAnimationFrame = () => { waiting = []; };

// why: twice the pixels keep the tiles and their hatching clean once the page is shot at its real size.
Object.defineProperty(window, "devicePixelRatio", { value: 2 });

function scrolledAt(seconds: number) {
  const next = Math.max(1, SCROLL.findIndex(([at]) => at > seconds));
  const [[from, start], [to, end]] = [SCROLL[next - 1], SCROLL[next]];
  return lerp(start, end, (seconds - from) / (to - from));
}

function step(frame: number) {
  const seconds = frame / FRAMES_PER_SECOND;
  section.style.top = `${-scrolledAt(seconds) * (STORY_HEIGHT - 1) * innerHeight}px`;
  card.style.setProperty("--title", `${smootherstep(seconds, TITLE.from, TITLE.to)}`);

  const line = CAPTIONS.find(({ from, to }) => seconds >= from && seconds < to);
  caption.textContent = line?.text ?? "";
  if (line) caption.style.opacity = `${line.from === 0 && seconds < 1 ? 1 : clamp(Math.min(seconds - line.from, line.to - seconds) / CAPTION_FADE, 0, 1)}`;

  const callbacks = waiting;
  waiting = [];
  callbacks.forEach((callback) => callback(seconds * 1000));
  card.style.setProperty("--night-share", section.style.getPropertyValue("--night-share"));
}

const painted = () => new Promise<void>((done) => paint(() => paint(() => done())));

window.draw = async (from, to) => {
  for (let frame = from; frame <= to; frame++) step(frame);
  await painted();
};

section.style.height = `${STORY_HEIGHT * 100}vh`;
section.style.top = "0";
playStory(section, canvas, () => {});

window.ready = (async () => {
  await Promise.all(['300 85px "Newsreader Variable"', '400 21px "Newsreader Variable"', '500 28px "Geist Variable"'].map((font) => document.fonts.load(font)));
  while (waiting.length === 0) await painted();
})();
