import cloth from "../art/brief.webp";

type Draw = (c: CanvasRenderingContext2D, t: number) => void;

export const FILM = { width: 48, height: 27 };
const LOOP_SECONDS = 6;

const box = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const disc = (c: CanvasRenderingContext2D, color: string, x: number, y: number, radius: number) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, radius, 0, Math.PI * 2);
  c.fill();
};
const shape = (c: CanvasRenderingContext2D, color: string, points: [number, number][]) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y]) => c.lineTo(x, y));
  c.fill();
};
const range = (count: number) => Array.from({ length: count }, (_, i) => i);
const wave = (t: number, shift = 0) => Math.sin((t + shift) * Math.PI * 2);
const mountain = (c: CanvasRenderingContext2D, color: string) => shape(c, color, [[4, 21], [15, 8], [20, 13], [29, 5], [44, 21]]);

const nightMarket: Draw = (c, t) => {
  box(c, "#1d1636", 0, 0, 48, 27);
  range(12).forEach((i) => disc(c, ["#ff9a3c", "#ffd27a", "#f0643a"][i % 3], (i * 11 + 4) % 48, 4 + ((i * 5) % 9) + wave(t, i / 7), 1.7));
  range(4).forEach((i) => {
    shape(c, i % 2 ? "#f2dfb8" : "#d9482f", [[i * 12, 20], [i * 12 + 5.5, 15], [i * 12 + 11, 20]]);
    box(c, "#6b3f2c", i * 12 + 1, 20, 9, 7);
  });
  range(5).forEach((i) => box(c, "#ffe7b0", (i * 13 + t * 48) % 48, 22, 1.5, 4));
};

const rainGarden: Draw = (c, t) => {
  box(c, "#3f83bd", 0, 0, 48, 27);
  range(26).forEach((i) => box(c, "#cfe9fb", (i * 17) % 48, (i * 7 + t * 81) % 27, 0.9, 3));
  box(c, "#2c5a3c", 0, 21, 48, 6);
  range(9).forEach((i) => {
    const height = 4 + ((i * 3) % 5) + 3 * t;
    box(c, "#7cc46b", i * 5.4 + 2, 22 - height, 1.4, height);
    disc(c, i % 2 ? "#f7c948" : "#f4a3b5", i * 5.4 + 2.7, 21 - height, 1.7);
  });
};

const smokeWindow: Draw = (c, t) => {
  const smoke = 0.5 + 0.5 * wave(t, 0.25);
  box(c, "#8cc4e8", 0, 0, 48, 27);
  mountain(c, "#5f8f78");
  range(6).forEach((i) => box(c, i % 2 ? "#d9503c" : "#e9b44c", i * 8 + 1, 19, 6, 8));
  box(c, `rgb(148 124 108 / ${0.92 * smoke})`, 0, 0, 48, 27);
  const leaf = 4 + 18 * smoke;
  const frame = "#1f5468";
  box(c, frame, 0, 0, 48, 2.5);
  box(c, frame, 0, 24.5, 48, 2.5);
  [2, 2 + leaf, 45 - leaf, 45].forEach((x) => box(c, frame, x - 1, 0, 2.5, 27));
};

const nightBus: Draw = (c, t) => {
  box(c, "#141d3a", 0, 0, 48, 27);
  range(7).forEach((i) => box(c, i % 2 ? "#26335c" : "#1f2a4e", i * 7, 5 + ((i * 4) % 8), 6, 18));
  range(14).forEach((i) => box(c, "#f7d57e", (i * 7 + 2) % 48, 8 + ((i * 5) % 11), 1.2, 1.2));
  box(c, "#0b1126", 0, 22, 48, 5);
  const x = t * 80 - 26;
  box(c, "#f0a02f", x, 13, 22, 10);
  range(4).forEach((i) => box(c, "#fff2c4", x + 2 + i * 5, 15, 3.4, 3.4));
  disc(c, "#e8e8f2", x + 5, 23, 2);
  disc(c, "#e8e8f2", x + 17, 23, 2);
  shape(c, "rgb(255 236 170 / 0.5)", [[x + 22, 19], [x + 36, 16], [x + 36, 25]]);
};

const phoneAtTheFence: Draw = (c, t) => {
  const growth = Math.min(1, t * 1.7);
  box(c, "#e3c9a0", 0, 0, 48, 27);
  range(12).forEach((i) => box(c, "#b08a5c", i * 4.2, 9, 2.6, 14));
  box(c, "#8a6a45", 0, 12, 48, 1.4);
  box(c, "#8f9a6b", 0, 23, 48, 4);
  box(c, "#16202f", 12, 2, 24, 23);
  box(c, "#aee0f5", 14, 4, 20, 19);
  box(c, "#5fae57", 14, 19, 20, 4);
  [18, 24, 30].forEach((x, i) => {
    const size = Math.max(0, growth * 1.5 - i * 0.2) * 3.4;
    box(c, "#7a5230", x - 0.6, 19 - size * 1.7, 1.4, size * 1.7);
    disc(c, i === 1 ? "#2f8f4e" : "#48b062", x, 18 - size * 1.7, Math.min(size, 4.2));
  });
  disc(c, "#ffd34f", 31, 6.5, 1.5);
};

const sunrise: Draw = (c, t) => {
  const height = 0.5 - 0.5 * Math.cos(t * Math.PI * 2);
  box(c, `hsl(${18 + height * 185} 82% ${46 + height * 24}%)`, 0, 0, 48, 27);
  disc(c, "#fff0a8", 24, 23 - height * 16, 5);
  shape(c, "#9b4d6d", [[0, 27], [0, 17], [12, 12], [25, 22], [38, 14], [48, 19], [48, 27]]);
  shape(c, "#59305a", [[0, 27], [0, 23], [16, 19], [33, 25], [48, 20], [48, 27]]);
};

const paperBlocks: Draw = (c, t) => {
  box(c, "#1f6b62", 0, 0, 48, 27);
  range(8).forEach((i) => {
    const height = 5 + 7 * (1 + wave(t, i / 8));
    box(c, "#fbf3df", i * 5.6 + 2, 25 - height, 3, height);
    box(c, "#d8c6a0", i * 5.6 + 5, 25 - height, 1.5, height);
  });
  box(c, "#f2b63d", 0, 25, 48, 2);
};

const crossing: Draw = (c, t) => {
  box(c, "#6d7684", 0, 0, 48, 27);
  range(8).forEach((i) => box(c, "#f6f3ea", i * 6.4, 9, 3.6, 14));
  const x = t * 60 - 6;
  const step = wave(t * 5) * 2;
  disc(c, "#5a3322", x, 5.5, 2.3);
  box(c, "#f3b323", x - 2, 8, 4.4, 7);
  shape(c, "#23406e", [[x - 1.5, 15], [x + 1, 15], [x + step + 1, 22], [x + step - 1, 22]]);
  shape(c, "#23406e", [[x - 0.5, 15], [x + 2, 15], [x - step + 1, 22], [x - step - 1, 22]]);
};

const ferry: Draw = (c, t) => {
  box(c, "#f3cf8e", 0, 0, 48, 27);
  disc(c, "#ef6a3a", 36, 10, 4.5);
  const [x, y] = [18 + 6 * wave(t), 13 + wave(t * 2)];
  shape(c, "#fbf6ea", [[x, y - 9], [x, y + 1], [x + 9, y + 1]]);
  shape(c, "#8c2f2a", [[x - 7, y + 2], [x + 11, y + 2], [x + 7, y + 6], [x - 4, y + 6]]);
  range(3).forEach((row) => range(9).forEach((i) => disc(c, ["#2f86b5", "#1f6794", "#174f78"][row], ((i * 7 + t * 14 * (row + 1)) % 63) - 7, 20 + row * 3.5, 4)));
  box(c, "#174f78", 0, 25, 48, 2);
};

const route: Draw = (c, t) => {
  box(c, "#efe6cf", 0, 0, 48, 27);
  range(5).forEach((i) => box(c, "#d3e3c4", (i * 19) % 44, (i * 11) % 22, 8, 5));
  range(5).forEach((i) => box(c, "#fff", i * 10 + 3, 0, 1.6, 27));
  range(3).forEach((i) => box(c, "#fff", 0, i * 8 + 4, 48, 1.6));
  const stops: [number, number][] = [[4, 21], [14, 21], [14, 13], [34, 13], [34, 5], [44, 5]];
  const reached = Math.min(1, t * 1.3) * (stops.length - 1);
  c.strokeStyle = "#d8432b";
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(...stops[0]);
  let head = stops[0];
  stops.slice(1).forEach(([x, y], i) => {
    const part = Math.min(1, Math.max(0, reached - i));
    if (part === 0) return;
    head = [stops[i][0] + (x - stops[i][0]) * part, stops[i][1] + (y - stops[i][1]) * part];
    c.lineTo(...head);
  });
  c.stroke();
  disc(c, "#1f5fa8", ...head, 2.6);
};

const FILMS = [nightMarket, rainGarden, smokeWindow, nightBus, phoneAtTheFence, sunrise, paperBlocks, crossing, ferry, route];
export const WINNER = FILMS.indexOf(phoneAtTheFence);
export const REEL = { columns: 5, rows: 2 };

/** Draws the current frame of all ten films side by side, five to a row. */
export function drawReel(c: CanvasRenderingContext2D, seconds: number) {
  FILMS.forEach((draw, i) => {
    c.save();
    c.translate((i % REEL.columns) * FILM.width, Math.floor(i / REEL.columns) * FILM.height);
    c.beginPath();
    c.rect(0, 0, FILM.width, FILM.height);
    c.clip();
    draw(c, (seconds / LOOP_SECONDS + i * 0.13) % 1);
    c.restore();
  });
}

export const BRIEF = { width: 1024, height: 1440 };
const FLAT_CLOTH = { middle: 510, top: 333, height: 801 };
const BRIEF_SECTIONS = [
  { title: "The problem", text: "Empty lots stay empty for years." },
  { title: "The limits", text: "Any phone, and no app to install." },
  { title: "The people", text: "They already stop at the fence." },
];

export async function drawBrief(c: CanvasRenderingContext2D) {
  const art = new Image();
  art.src = cloth;
  await Promise.all([art.decode(), document.fonts.load('400 21px "Newsreader Variable"')]);
  c.drawImage(art, 0, 0, BRIEF.width, BRIEF.height);
  c.textAlign = "center";
  const write = (text: string, share: number, size: number, color: string) => {
    c.fillStyle = color;
    c.font = `400 ${size}px "Newsreader Variable", Georgia, serif`;
    c.fillText(text, FLAT_CLOTH.middle, FLAT_CLOTH.top + share * FLAT_CLOTH.height);
  };
  write("The brief", 0.21, 132, "#2b1d10");
  BRIEF_SECTIONS.forEach(({ title, text }, i) => {
    const share = 0.39 + i * 0.215;
    write(title, share, 36, "#1b5a97");
    write(text, share + 0.066, 44, "#2b1d10");
  });
}
