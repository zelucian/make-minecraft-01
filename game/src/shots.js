// The screenshot scenes behind ?shot=title|play|end. Each one starts a fresh island from the seed and
// then plays the real rules forward, so the same seed always gives the same frame: the title over the
// untouched island, a mid-game with the tide partway up and a tower built out of it, and the win screen.
import { AIR, BREATH, PLANK, ROCK, SHARDS, SOIL, TIDE_EVERY, TURF, PLAYER } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/**
 * Set `game` to the named scene (title, play or end; any other name is the title), returning the best
 * time the screen shows.
 */
export function stageShot(name, game) {
  game.reset();
  game.run.time = 12;

  if (name === 'end') {
    game.run.mode = MODE_WON;
    game.run.shards = SHARDS;
    game.run.time = 443;
    game.run.dug = 168;
    game.run.placed = 94;
    game.run.messageTime = 0;
    for (const spot of game.world.state.shards) game.world.set(spot[0], spot[1], AIR);
    game.run.tideTimer = TIDE_EVERY * 0.3;
    return 0;
  }

  if (name !== 'play') {
    game.run.mode = MODE_TITLE;
    game.run.time = 6;
    return 0;
  }

  // Play: the tide has already climbed 13 rows, and the diver has built a tower out of the water.
  const world = game.world;
  game.run.mode = MODE_PLAY;
  for (let i = 0; i < 13; i += 1) world.riseTide();
  game.run.rises = world.state.rises;
  game.run.tideRow = world.state.seaRow;
  game.run.tideTimer = TIDE_EVERY - 9.4;

  // Stand at the shoreline the sea has just reached, so the water reads on screen.
  const seaRow = world.state.seaRow;
  let shoreX = Math.floor(world.width * 0.3);
  let closest = Number.POSITIVE_INFINITY;
  for (let x = 26; x < Math.floor(world.width / 2); x += 1) {
    const gap = Math.abs(world.state.surface[x] - (seaRow + 1));
    if (gap < closest) {
      closest = gap;
      shoreX = x;
    }
  }

  const ground = world.topAt(shoreX);
  const lift = 7;
  const materials = [PLANK, ROCK, SOIL, PLANK, ROCK, SOIL, TURF];
  for (let i = 1; i <= lift; i += 1) {
    world.set(shoreX, ground - i, materials[(i - 1) % materials.length]);
    if (i > 3 && i % 2 === 0) world.set(shoreX + 1, ground - i, ROCK);
  }
  world.set(shoreX - 1, ground - lift, PLANK);
  world.set(shoreX + 1, ground - lift, PLANK);

  const body = game.player.body;
  body.x = shoreX + 0.5 - PLAYER.width / 2;
  body.y = ground - lift - PLAYER.height - 0.02;
  body.vx = 0;
  body.vy = 0;
  body.onGround = true;
  body.wet = false;
  body.facing = 1;
  game.run.breath = BREATH;

  // Two Sunshards already found, and the world agrees: those two cells are gone.
  game.run.shards = 2;
  const taken = world.state.shards.splice(0, 2);
  for (const spot of taken) world.set(spot[0], spot[1], AIR);
  game.announce('Sunshard 2 of 6', 2.4);
  game.follow(1);
  return 0;
}
