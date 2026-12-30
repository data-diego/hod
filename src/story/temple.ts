export type Voxel = [x: number, y: number, z: number, paint: number];

const BASE_STEPS = 3;
const ROOF_SLOPE = 4;

/** Visible stones of a temple whose doorway holds a screen of `screenWidth` by `screenHeight`. The doorway floor is y = 0, and `paint` is 1 on blue stone. */
export function templeStones(screenWidth: number, screenHeight: number, limit: number): Voxel[] {
  const column = 2 * Math.floor(screenWidth / 18) + 1;
  for (let depth = Math.round(screenWidth * 0.62); depth > column; depth--) {
    const stones = visible(solid(screenWidth, screenHeight, column, depth));
    if (stones.length <= limit) return stones;
  }
  throw new Error(`No temple fits in ${limit} stones`);
}

function solid(screenWidth: number, screenHeight: number, column: number, depth: number) {
  const stones = new Map<string, number>();
  const put = (x: number, y: number, z: number, paint = 0) => stones.set(`${x},${y},${z}`, paint);
  const block = (halfWidth: number, halfDepth: number, from: number, to: number, isPainted = (_x: number, _z: number) => false) => {
    for (let y = from; y < to; y++)
      for (let x = -halfWidth; x <= halfWidth; x++)
        for (let z = -halfDepth; z <= halfDepth; z++) put(x, y, z, Number(isPainted(x, z)));
  };

  const radius = column / 2;
  const inner = Math.ceil(screenWidth / 2 + radius + 1);
  const outer = inner + Math.round(column * 1.8);
  const halfWidth = outer + Math.ceil(radius);
  const halfDepth = Math.ceil(depth / 2 + radius);
  const columnHeight = screenHeight + 3;

  for (let step = 0; step < BASE_STEPS; step++) block(halfWidth + 1 + step * 2, halfDepth + 1 + step * 2, -1 - step, -step);

  const reach = Math.ceil(radius) + 1;
  for (const cx of [-outer, -inner, inner, outer])
    for (const cz of [-Math.round(depth / 2), Math.round(depth / 2)])
      for (let y = 0; y < columnHeight; y++) {
        const isCapital = y === 0 || y >= columnHeight - 2;
        for (let x = -reach; x <= reach; x++)
          for (let z = -reach; z <= reach; z++)
            if (isCapital ? Math.max(Math.abs(x), Math.abs(z)) <= radius + 0.5 : Math.hypot(x, z) <= radius) put(cx + x, y, cz + z);
      }

  const frieze = columnHeight + 1;
  const cornice = frieze + Math.max(3, column - 1);
  const panel = column + 1;
  const isPanel = (at: number) => Math.abs(at) % panel > 1;
  block(halfWidth, halfDepth, columnHeight, frieze);
  block(halfWidth, halfDepth, frieze, cornice, (x, z) => isPanel(Math.abs(z) === halfDepth ? x : z));
  block(halfWidth + 2, halfDepth + 2, cornice, cornice + 1);
  for (let y = cornice + 1, half = halfWidth + 2; half > 0; y++, half -= ROOF_SLOPE)
    block(half, halfDepth + 1, y, y + 1, (x, z) => Math.abs(z) === halfDepth + 1 && Math.abs(x) < half - ROOF_SLOPE - 1);
  return stones;
}

// why: the camera always stands in front, above and to the left, so the other stones are never seen.
const visible = (stones: Map<string, number>) =>
  [...stones]
    .map(([key, paint]) => [...key.split(",").map(Number), paint] as Voxel)
    .filter(([x, y, z]) => !(stones.has(`${x},${y},${z + 1}`) && stones.has(`${x},${y + 1},${z}`) && stones.has(`${x - 1},${y},${z}`)));
