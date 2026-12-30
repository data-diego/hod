import {
  BoxGeometry, CanvasTexture, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearMipmapLinearFilter, MathUtils, Mesh, NearestFilter, PerspectiveCamera,
  PlaneGeometry, Scene, ShaderMaterial, type Texture, Vector2, Vector3, Vector4, WebGLRenderer,
} from "three";
import { BRIEF, drawBrief, drawReel, FILM, REEL, WINNER } from "./films";
import { templeStones } from "./temple";
import tileFragment from "./tile.frag.glsl?raw";
import tileVertex from "./tile.vert.glsl?raw";

export const LAST_ACT = 3;

const FILM_WIDTH = FILM.width;
const FLOOR = -40;
const WINNER_ZOOM = 1.75;
const WINNER_HEIGHT = 10;
const CAPTION_SHARE = 0.27;
const FRAMES_PER_SECOND = 12;
const PATH_ROWS = 12;
const BRIEF_OVERLAP = 1.03;
const REVEAL_SECONDS = 1.8;
const { clamp, smoothstep, lerp, damp } = MathUtils;

type View = { width: number; height: number; y: number; yaw: number; pitch: number };

const WIDE = {
  tiles: { columns: 48, rows: 27, pageColumns: 96, pageRows: 135 },
  shelves: [3, 4, 3],
  heap: 105,
  views: [
    { width: 80, height: 84, y: 0, yaw: -0.38, pitch: 0.1 },
    { width: 236, height: 122, y: -2, yaw: 0, pitch: -0.04 },
    { width: 236, height: 112, y: -8, yaw: 0.12, pitch: 0.12 },
    { width: 124, height: 78, y: -14, yaw: -0.5, pitch: 0.17 },
  ] satisfies View[],
};

const TALL: typeof WIDE = {
  tiles: { columns: 32, rows: 18, pageColumns: 64, pageRows: 90 },
  shelves: [2, 2, 2, 2, 2],
  heap: 46,
  views: [
    { width: 62, height: 84, y: 0, yaw: -0.3, pitch: 0.1 },
    { width: 112, height: 172, y: 0, yaw: 0, pitch: 0 },
    { width: 98, height: 108, y: -8, yaw: 0.1, pitch: 0.12 },
    { width: 114, height: 84, y: -14, yaw: -0.42, pitch: 0.17 },
  ],
};

/**
 * Plays the story on `canvas` as `section` scrolls past: 0 the brief, 1 ten films, 2 one left standing, 3 the temple.
 * Calls `onAct` with the act on screen, or null between acts. Throws when WebGL is missing. Returns a function that stops it.
 */
export function playStory(section: HTMLElement, canvas: HTMLCanvasElement, onAct: (act: number | null) => void) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  const isStill = matchMedia("(prefers-reduced-motion: reduce)");
  const camera = new PerspectiveCamera(30, 1, 1, 3000);
  const scene = new Scene();
  const world = new Group();
  scene.add(world);

  const reel = canvasOf(FILM.width * REEL.columns, FILM.height * REEL.rows);
  const reelTexture = pixelTexture(reel.canvas);
  drawReel(reel, 0);

  const paper = canvasOf(BRIEF.width, BRIEF.height);
  const briefTexture = new CanvasTexture(paper.canvas);
  briefTexture.flipY = false;
  briefTexture.minFilter = LinearMipmapLinearFilter;
  briefTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  let isBriefDrawn = false;
  drawBrief(paper).then(() => {
    briefTexture.needsUpdate = true;
    isBriefDrawn = true;
  });

  const shadow = floorShadow();
  world.add(shadow);

  let stage = WIDE;
  let tiles = tileMesh(stage, reelTexture, briefTexture);
  world.add(tiles);

  let act = storyAct(section);
  let reveal = 0;
  let shown: number | null | undefined;
  let lastTime = 0;
  let lastFrame = -1;
  const pointer = { x: 0, y: 0 };
  const sway = { x: 0, y: 0 };

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const next = camera.aspect < 0.85 ? TALL : WIDE;
    if (next === stage) return;
    stage = next;
    world.remove(tiles);
    discard(tiles);
    tiles = tileMesh(stage, reelTexture, briefTexture);
    world.add(tiles);
  };

  const frame = (milliseconds: number) => {
    const seconds = milliseconds / 1000;
    const elapsed = Math.min(0.1, seconds - lastTime);
    lastTime = seconds;

    const target = storyAct(section);
    act = isStill.matches ? Math.round(target) : damp(act, target, 7, elapsed);
    if (isStill.matches) reveal = 1;
    else if (isBriefDrawn) reveal = Math.min(1, reveal + elapsed / REVEAL_SECONDS);
    const nearest = Math.round(act);
    const current = Math.abs(act - nearest) < 0.3 ? nearest : null;
    if (current !== shown) onAct((shown = current));

    // why: only the link preview (og/card.css) goes dark. The page keeps its own ground.
    const night = smoothstep(act, 0.15, 0.7) * (1 - smoothstep(act, 2.2, 2.75));
    section.style.setProperty("--night-share", `${Math.round(night * 100)}%`);

    const reelFrame = isStill.matches ? 0 : Math.floor(seconds * FRAMES_PER_SECOND);
    if (reelFrame !== lastFrame) {
      lastFrame = reelFrame;
      drawReel(reel, isStill.matches ? 2 : seconds);
      reelTexture.needsUpdate = true;
    }

    const { uniforms } = tiles.material;
    uniforms.uAct.value = act;
    uniforms.uReveal.value = reveal;
    uniforms.uTime.value = isStill.matches ? 0 : seconds;
    uniforms.uHatch.value = 5 * renderer.getPixelRatio();
    shadow.material.uniforms.uStrength.value = 0.5 * smoothstep(act, 2.3, 3);

    sway.x = damp(sway.x, pointer.x, 4, elapsed);
    sway.y = damp(sway.y, pointer.y, 4, elapsed);
    placeCamera(isStill.matches ? 0 : 1);
    renderer.render(scene, camera);
  };

  const placeCamera = (motion: number) => {
    const from = Math.min(LAST_ACT - 1, Math.floor(clamp(act, 0, LAST_ACT)));
    const mix = smoothstep(act - from, 0, 1);
    const view = (key: keyof View) => lerp(stage.views[from][key], stage.views[from + 1][key], mix);
    const slope = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(view("height") / (1 - CAPTION_SHARE) / slope, view("width") / camera.aspect / slope);
    const visibleHeight = distance * slope;
    const yaw = view("yaw") + sway.x * 0.09 * motion;
    const pitch = view("pitch") + sway.y * 0.05 * motion;
    const centre = new Vector3(0, view("y") - (CAPTION_SHARE / 2) * visibleHeight, 0);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(centre);
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    const entering = clamp(canvas.getBoundingClientRect().top / innerHeight, 0, 1);
    world.position.y = entering * 0.07 * visibleHeight;
  };

  const followPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = (event.clientY / innerHeight) * 2 - 1;
  };

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => renderer.setAnimationLoop(entry.isIntersecting ? frame : null));
  visibility.observe(section);
  addEventListener("pointermove", followPointer);

  return () => {
    sizes.disconnect();
    visibility.disconnect();
    removeEventListener("pointermove", followPointer);
    renderer.setAnimationLoop(null);
    discard(tiles);
    discard(shadow);
    reelTexture.dispose();
    briefTexture.dispose();
    renderer.dispose();
  };
}

function storyAct(section: HTMLElement) {
  const { top, height } = section.getBoundingClientRect();
  const scrolled = clamp(-top / (height - innerHeight), 0, 1);
  return smoothstep(scrolled, 0.06, 0.28) + smoothstep(scrolled, 0.42, 0.62) + smoothstep(scrolled, 0.72, 0.93);
}

function canvasOf(width: number, height: number) {
  const context = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d");
  if (!context) throw new Error("No 2D canvas");
  return context;
}

function pixelTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = texture.magFilter = NearestFilter;
  return texture;
}

function discard(mesh: Mesh<InstancedBufferGeometry | PlaneGeometry, ShaderMaterial>) {
  mesh.geometry.dispose();
  mesh.material.dispose();
}

function shelfSpots(shelves: number[]) {
  const [stepX, stepY] = [FILM_WIDTH + 7, FILM.height + 8];
  return shelves.flatMap((count, row) =>
    Array.from({ length: count }, (_, i) => {
      const x = (i - (count - 1) / 2) * stepX;
      return { x, y: ((shelves.length - 1) / 2 - row) * stepY, z: (x * x) / 420 };
    }),
  );
}

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function shuffled<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function tileMesh({ tiles, shelves, heap }: typeof WIDE, reel: Texture, brief: Texture) {
  const { columns, rows, pageColumns, pageRows } = tiles;
  const perFilm = columns * rows;
  const count = pageColumns * pageRows;
  const random = seeded(7);
  const pitch = FILM_WIDTH / columns;
  const pagePitch = 50 / pageColumns;
  const spots = shelfSpots(shelves);
  const stones = shuffled(templeStones(columns, rows, count - perFilm), random);
  const lowest = -3;
  const highest = stones.reduce((top, [, y]) => Math.max(top, y), 0);
  const stoneY = (y: number) => FLOOR + (y - lowest + 0.5) * pitch;
  const front = stones.reduce((most, [, , z]) => Math.max(most, z), 0);
  const screenZ = front * 0.3;
  const pathColumns = Math.round(columns * 0.45);

  const attribute = (size: number) => new InstancedBufferAttribute(new Float32Array(count * size), size);
  const [slice, film, fallen, built] = [attribute(3), attribute(3), attribute(3), attribute(3)];
  const [page, cell, seed, role] = [attribute(2), attribute(2), attribute(4), attribute(4)];
  const pages = shuffled(Array.from({ length: count }, (_, i) => i), random);

  for (let i = 0, stone = 0; i < count; i++) {
    const filmIndex = Math.floor(i / perFilm);
    const isWinner = filmIndex === WINNER;
    const [column, row] = [i % columns, Math.floor((i % perFilm) / columns)];
    const [x, y] = [(column - (columns - 1) / 2) * pitch, ((rows - 1) / 2 - row) * pitch];
    const spot = spots[filmIndex];
    seed.setXYZW(i, random(), random(), random(), random());

    const [pageColumn, pageRow] = [pages[i] % pageColumns, Math.floor(pages[i] / pageColumns)];
    slice.setXYZ(i, (pageColumn - (pageColumns - 1) / 2) * pagePitch, ((pageRows - 1) / 2 - pageRow) * pagePitch, 0);
    page.setXY(i, (pageColumn + 0.5) / pageColumns, (pageRow + 0.5) / pageRows);
    film.setXYZ(i, spot.x + x, spot.y + y, spot.z);
    cell.setXY(i, ((filmIndex % REEL.columns) + (column + 0.5) / columns) / REEL.columns, (Math.floor(filmIndex / REEL.columns) + (row + 0.5) / rows) / REEL.rows);

    if (isWinner) {
      fallen.setXYZ(i, x * WINNER_ZOOM, WINNER_HEIGHT + y * WINNER_ZOOM, 0);
      built.setXYZ(i, x, stoneY((rows - 1) / 2) + y, screenZ * pitch);
      role.setXYZW(i, filmIndex, 1, 0.3, 0);
      continue;
    }
    const [angle, reach] = [random() * Math.PI * 2, Math.sqrt(random())];
    const heapX = Math.cos(angle) * reach * heap;
    fallen.setXYZ(i, heapX, FLOOR + random() ** 2 * 15 * (1 - reach) + 0.4, Math.sin(angle) * reach * 34);
    const voxel = stones[stone++];
    if (voxel) {
      const [stoneX, height, stoneZ, paint] = voxel;
      built.setXYZ(i, stoneX * pitch, stoneY(height), stoneZ * pitch);
      role.setXYZW(i, filmIndex, 0, (height - lowest) / (highest - lowest), paint);
    } else {
      const slab = stone - stones.length - 1;
      const [across, along] = [(slab % pathColumns) - (pathColumns - 1) / 2, Math.floor(slab / pathColumns)];
      if (along < PATH_ROWS) built.setXYZ(i, across * pitch * 1.25, FLOOR, (front + 2 + along * 1.25) * pitch);
      else built.setXYZ(i, 0, FLOOR + pitch, 0);
      role.setXYZW(i, filmIndex, 0, 0, 0);
    }
  }

  const geometry = new InstancedBufferGeometry();
  const cube = new BoxGeometry(1, 1, 1);
  geometry.index = cube.index;
  geometry.setAttribute("position", cube.getAttribute("position"));
  geometry.setAttribute("normal", cube.getAttribute("normal"));
  Object.entries({ aBrief: slice, aFilm: film, aFallen: fallen, aBuilt: built, aPage: page, aCell: cell, aSeed: seed, aRole: role })
    .forEach(([name, values]) => geometry.setAttribute(name, values));
  geometry.instanceCount = count;

  const mesh = new Mesh(geometry, new ShaderMaterial({
    vertexShader: tileVertex,
    fragmentShader: tileFragment,
    uniforms: {
      uAct: { value: 0 },
      uReveal: { value: 0 },
      uTime: { value: 0 },
      uHatch: { value: 5 },
      uSizes: { value: new Vector4(pagePitch * BRIEF_OVERLAP, pitch * 0.93, pitch * 0.93 * WINNER_ZOOM, pitch) },
      uReel: { value: reel },
      uBrief: { value: brief },
      uPage: { value: new Vector2(pageColumns, pageRows).divideScalar(BRIEF_OVERLAP) },
    },
  }));
  mesh.frustumCulled = false;
  return mesh;
}

function floorShadow() {
  const mesh = new Mesh(new PlaneGeometry(210, 150), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uStrength: { value: 0 } },
    vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uStrength; varying vec2 vAt; void main() { gl_FragColor = vec4(0.29, 0.19, 0.06, uStrength * smoothstep(1.0, 0.25, length(vAt))); }",
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = FLOOR - 0.6;
  return mesh;
}
