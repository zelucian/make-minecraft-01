// The block grid of Shardtide: the island's generation from one seed (a lens of rock in a low sea,
// rolling hills, beaches, cave worms, trees, a great tree, two sky islets, a deep pit and six buried
// Sunshards), reading and writing cells, digging and placing, sand that falls when nothing holds it
// up, and the tide: the sea row climbing one tile at a time and flooding every air cell below it.
import {
  AIR, ANCHOR, BLOCKS, FALL_EVERY, FROND, ROCK, SAND, SEA, SHARD, SHARDS, SOIL, TIMBER, TURF, WORLD,
} from './config.js';

/** How far the island's land reaches either side of the middle, in tiles. */
const ISLAND_HALF = 88;

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, surface: new Int16Array(w), shards: [], seaRow: WORLD.seaStart, rises: 0, fallClock: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : ANCHOR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const isSea = (x, y) => get(x, y) === SEA;

  /**
   * The island's surface row at column x: rolling hills over the middle, falling away through beaches
   * into the seabed at both edges, so the land is a lens with the sea around it.
   */
  function heightAt(x) {
    const d = Math.abs(x - w / 2) / ISLAND_HALF;
    const hills =
      Math.sin(x * 0.065) * 4.2 +
      Math.sin(x * 0.021 + 1.9) * 6.5 +
      Math.sin(x * 0.14 + 0.4) * 1.5 +
      Math.sin(x * 0.011 + 0.2) * 3.4;
    const falloff = Math.min(1, Math.max(0, d)) ** 3.1;
    return Math.max(34, Math.min(h - 6, Math.round(62 + hills + falloff * 48)));
  }

  function seedTerrain() {
    for (let x = 0; x < w; x += 1) {
      const top = heightAt(x);
      state.surface[x] = top;
      const beach = top >= 86;
      for (let y = top; y < h; y += 1) {
        const depth = y - top;
        let id = ROCK;
        if (depth === 0) id = beach ? SAND : TURF;
        else if (depth < 4) id = beach ? SAND : SOIL;
        set(x, y, id);
      }
      set(x, h - 1, ANCHOR);
      if (x % 9 === 0) set(x, h - 2, ANCHOR);
    }
  }

  /** Open a round pocket of cave air, but never through the crust or into the sky. */
  function carve(cx, cy, radius) {
    for (let y = Math.floor(cy - radius); y <= cy + radius; y += 1) {
      for (let x = Math.floor(cx - radius); x <= cx + radius; x += 1) {
        if (!inside(x, y)) continue;
        if (x < 1 || x >= w - 1) continue;
        if (y < state.surface[x] + 2) continue;
        if (y > h - 3) continue;
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > radius) continue;
        const id = get(x, y);
        if (id === ROCK || id === SOIL || id === SAND) set(x, y, AIR);
      }
    }
  }

  /** Caves: a pack of worms wandering through the rock between the crust and the deep water. */
  function carveCaves() {
    for (let i = 0; i < 36; i += 1) {
      let cx = 22 + random() * (w - 44);
      let cy = state.surface[Math.floor(cx)] + 6 + random() * 16;
      const steps = 26 + Math.floor(random() * 52);
      for (let s = 0; s < steps; s += 1) {
        carve(cx, cy, 1.1 + random() * 1.3);
        cx += (random() - 0.5) * 3.4;
        cy += (random() - 0.5) * 2.6;
        cx = Math.max(18, Math.min(w - 18, cx));
        const floor = state.surface[Math.floor(cx)] + 4;
        cy = Math.max(floor, Math.min(94, cy));
      }
    }
  }

  /** A shaft straight down from the surface with a chamber at its foot: the deep pit and its Sunshard. */
  function carvePit(px) {
    const top = state.surface[px];
    const bottom = Math.min(94, top + 26);
    for (let y = top; y <= bottom; y += 1) {
      set(px, y, AIR);
      set(px + 1, y, AIR);
    }
    for (let y = bottom - 3; y <= bottom; y += 1) {
      for (let x = px - 2; x <= px + 3; x += 1) {
        if (get(x, y) !== ANCHOR) set(x, y, AIR);
      }
    }
    // Set a floor under the chamber so the shard has something to rest on.
    for (let x = px - 3; x <= px + 4; x += 1) if (get(x, bottom + 1) === AIR) set(x, bottom + 1, ROCK);
    set(px, bottom, SHARD);
    return [px, bottom];
  }

  /** The tallest hill's great tree: a tall trunk and a broad crown with a Sunshard above it. */
  function greatTree(pitX) {
    let bx = Math.floor(w / 2);
    let best = Number.POSITIVE_INFINITY;
    for (let x = 40; x < w - 40; x += 1) {
      if (Math.abs(x - pitX) < 14) continue;
      if (state.surface[x] < best) {
        best = state.surface[x];
        bx = x;
      }
    }
    const top = state.surface[bx];
    for (let i = 1; i <= 17; i += 1) set(bx, top - i, TIMBER);
    const crownY = top - 16;
    for (let dy = -5; dy <= 2; dy += 1) {
      for (let dx = -7; dx <= 7; dx += 1) {
        if ((dx * dx) / 49 + (dy * dy) / 25 > 1) continue;
        if (get(bx + dx, crownY + dy) === AIR) set(bx + dx, crownY + dy, FROND);
      }
    }
    set(bx, crownY - 6, SHARD);
    state.greatX = bx;
    return [bx, crownY - 6];
  }

  /** Ordinary trees on the turf: a short trunk and a ragged crown, spaced out along the hills. */
  function plantTrees(pitX) {
    let last = -99;
    for (let x = 14; x < w - 14; x += 1) {
      const top = state.surface[x];
      if (get(x, top) !== TURF) continue;
      if (top > 84) continue;
      if (Math.abs(x - Math.floor(w / 2)) < 5) continue;
      if (Math.abs(x - (state.greatX ?? -99)) < 9) continue;
      if (Math.abs(x - pitX) < 4) continue;
      if (x - last < 6) continue;
      if (random() > 0.16) continue;
      last = x;
      const trunk = 4 + Math.floor(random() * 4);
      for (let i = 1; i <= trunk; i += 1) set(x, top - i, TIMBER);
      const crown = top - trunk;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          if (dx * dx + dy * dy > 5.4) continue;
          if (get(x + dx, crown + dy) === AIR) set(x + dx, crown + dy, FROND);
        }
      }
    }
  }

  /** A floating islet in the sky, its top turfed and its middle holding a Sunshard. Only a build reaches it. */
  function islet(cx, cy, halfWidth) {
    for (let dx = -halfWidth; dx <= halfWidth; dx += 1) {
      const top = cy + Math.round(((dx * dx) / (halfWidth * halfWidth)) * 2.2);
      set(cx + dx, top, TURF);
      set(cx + dx, top + 1, ROCK);
      set(cx + dx, top + 2, ROCK);
    }
    set(cx - 1, cy + 3, ROCK);
    set(cx, cy + 3, ROCK);
    set(cx + 1, cy + 3, ROCK);
    set(cx, cy - 1, SHARD);
    return [cx, cy - 1];
  }

  /**
   * The last resort for a Sunshard: carve a small room into a column at a fixed depth and set the shard
   * on its floor. A world must always hold all six, whatever the caves happened to leave behind.
   */
  function carveAlcove(x) {
    const y = Math.min(93, state.surface[Math.max(0, Math.min(w - 1, x))] + 18);
    for (let dy = -2; dy <= 0; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (get(x + dx, y + dy) !== ANCHOR) set(x + dx, y + dy, AIR);
      }
    }
    set(x, y + 1, ROCK);
    set(x, y, SHARD);
    return [x, y];
  }

  /** Hide a Sunshard in a stone cell that a cave already runs past, so it glows out of the rock. */
  function hideCaveShard(gap) {
    for (let pass = 0; pass < 2; pass += 1) {
      for (let tries = 0; tries < 900; tries += 1) {
        const x = 24 + Math.floor(random() * (w - 48));
        const y = 68 + Math.floor(random() * 24);
        if (get(x, y) !== ROCK || !solid(x, y + 1)) continue;
        if (state.shards.some(([sx]) => Math.abs(sx - x) < gap)) continue;
        if (pass === 0) {
          let open = false;
          if (get(x - 1, y) === AIR || get(x + 1, y) === AIR || get(x, y - 1) === AIR) open = true;
          if (!open) continue;
        }
        set(x, y, SHARD);
        return [x, y];
      }
    }
    return null;
  }

  /** If the caves give no room, put a shard in plain rock: a world must always hold all six. */
  function forceCaveShard() {
    for (let y = 92; y >= 66; y -= 1) {
      for (let x = 24; x < w - 24; x += 1) {
        if (get(x, y) !== ROCK || !solid(x, y + 1)) continue;
        if (state.shards.some(([sx]) => Math.abs(sx - x) < 28)) continue;
        set(x, y, SHARD);
        return [x, y];
      }
    }
    return null;
  }

  /** The tide: every air cell at or below the sea row becomes sea, bottom up through caves and towers alike. */
  function flood() {
    const row = Math.max(0, state.seaRow);
    for (let y = row; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (cells[index(x, y)] === AIR) cells[index(x, y)] = SEA;
      }
    }
  }

  /** Climb the sea one row and flood behind it. */
  function riseTide() {
    if (state.seaRow <= 1) return state.seaRow;
    state.seaRow -= 1;
    state.rises += 1;
    flood();
    return state.seaRow;
  }

  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.seaRow = WORLD.seaStart;
    state.rises = 0;
    state.fallClock = 0;
    state.greatX = -99;
    seedTerrain();
    carveCaves();
    const pitX = Math.floor(w * 0.32);
    state.shards.push(carvePit(pitX));
    state.shards.push(greatTree(pitX));
    plantTrees(pitX);
    state.shards.push(islet(Math.floor(w * 0.24), 30, 4));
    state.shards.push(islet(Math.floor(w * 0.79), 22, 4));
    // The last two hide in the caves; when the rock gives no room, an alcove is carved for them, so a
    // world always holds all six and every run can be won.
    let alcoves = 0;
    while (state.shards.length < SHARDS) {
      const spot = hideCaveShard(44) ?? forceCaveShard();
      if (spot !== null) {
        state.shards.push(spot);
        continue;
      }
      state.shards.push(carveAlcove(58 + alcoves * 47));
      alcoves += 1;
    }
    flood();
  }

  /**
   * Break the cell; returns the block that was there, or AIR when nothing could be dug. A cell dug below
   * the sea row fills with sea at once, so no dry bubble survives under the tide line.
   */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || id === AIR || id === ANCHOR || id === SEA) return AIR;
    set(x, y, y >= state.seaRow ? SEA : AIR);
    return id;
  }

  /** Place block `id` in an empty or flooded cell; false when the cell holds something else. */
  function place(x, y, id) {
    if (!inside(x, y)) return false;
    const current = get(x, y);
    if (current !== AIR && current !== SEA) return false;
    set(x, y, id);
    return true;
  }

  /** Sand that nothing holds up falls a tile, sinking through the sea and pushing it up a row. */
  function settle(dt) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    for (let y = h - 2; y >= 0; y -= 1) {
      for (let x = 0; x < w; x += 1) {
        const id = cells[index(x, y)];
        if (!BLOCKS[id].loose) continue;
        const below = get(x, y + 1);
        if (below === AIR) {
          set(x, y + 1, id);
          set(x, y, AIR);
          fell += 1;
        } else if (below === SEA) {
          set(x, y, SEA);
          set(x, y + 1, id);
          fell += 1;
        }
      }
    }
    return fell;
  }

  /** The topmost solid cell of column x. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  generate();
  return {
    state,
    get,
    set,
    solid,
    isSea,
    dig,
    place,
    settle,
    riseTide,
    flood,
    topAt,
    generate,
    width: w,
    height: h,
  };
}
