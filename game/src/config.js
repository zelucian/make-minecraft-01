// Every tuning number of Shardtide in one place: the island's size, the block kinds and their names,
// the body that walks it, the tide's clock and the breath a diver has. Tiles are the unit of length,
// seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world in tiles, and the row the sea starts on: below the island's hills, up the seabed's edge. */
export const WORLD = { width: 220, height: 120, seaStart: 96 };
/** The sea climbs one row every this many seconds, for as long as the run lasts: the twist. */
export const TIDE_EVERY = 18;
/** How many Sunshards a world hides, and how long a diver's breath lasts, in seconds. */
export const SHARDS = 6;
export const BREATH = 10;
/** How many rows of rise it takes the sea to swallow the island's middle: the sky darkens over it. */
export const DROWN_ROWS = 36;
/** A loose block with nothing under it falls a tile every this many seconds. */
export const FALL_EVERY = 0.09;

export const AIR = 0;
export const TURF = 1;
export const SOIL = 2;
export const ROCK = 3;
export const TIMBER = 4;
export const PLANK = 5;
export const SAND = 6;
export const FROND = 7;
export const SHARD = 8;
export const SEA = 9;
export const ANCHOR = 10;

/**
 * Each block kind: its name, its colour for particles and icons, whether it is solid, whether it falls
 * when nothing holds it, how long a held mouse takes to break it, and whether it can be broken at all.
 */
export const BLOCKS = [
  { name: 'Air', color: '#000000', solid: false, loose: false, hard: 0, breakable: false },
  { name: 'Turf', color: '#5aa245', solid: true, loose: false, hard: 0.3, breakable: true },
  { name: 'Soil', color: '#8a5c38', solid: true, loose: false, hard: 0.26, breakable: true },
  { name: 'Rock', color: '#737a86', solid: true, loose: false, hard: 0.55, breakable: true },
  { name: 'Timber', color: '#7a5230', solid: true, loose: false, hard: 0.42, breakable: true },
  { name: 'Plank', color: '#bb8c54', solid: true, loose: false, hard: 0.36, breakable: true },
  { name: 'Sand', color: '#dcc98c', solid: true, loose: true, hard: 0.22, breakable: true },
  { name: 'Frond', color: '#357a44', solid: true, loose: false, hard: 0.14, breakable: true },
  { name: 'Sunshard', color: '#6cf2e4', solid: true, loose: false, hard: 0.5, breakable: true },
  { name: 'Sea', color: '#2f7cb4', solid: false, loose: false, hard: 0, breakable: false },
  { name: 'Anchor', color: '#24252c', solid: true, loose: false, hard: 0, breakable: false },
];

/** The blocks the player carries and places, in hotbar order (keys 1 to 6). */
export const HOTBAR = [TURF, SOIL, ROCK, TIMBER, PLANK, SAND];
/** What a fresh run starts with: enough to build a few steps and a roof before the sea arrives. */
export const START_BLOCKS = { [TURF]: 8, [SOIL]: 14, [ROCK]: 6, [TIMBER]: 2, [PLANK]: 6, [SAND]: 3 };

/** The diver's box, in tiles and tiles per second, and the hand's reach in tiles. */
export const PLAYER = {
  width: 0.78,
  height: 1.7,
  speed: 6.2,
  jump: 12,
  gravity: 34,
  reach: 5.2,
  swimSpeed: 3.6,
  swimRise: 34,
  waterDrag: 0.22,
};

/** The restart button the win and lose screens draw, and where to click it. */
export const RESTART_BUTTON = { x: VIEW.width / 2 - 118, y: 496, w: 236, h: 56 };
/** The fastest run kept between visits, in seconds. */
export const BEST_KEY = 'shardtide-best-time';
