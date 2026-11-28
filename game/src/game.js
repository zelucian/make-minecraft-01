// The rules of a run: the island and the diver, the tide clock, the blocks carried, the Sunshards found
// and how a run ends (six shards up, or no breath left). One step advances the tide, the falling sand,
// the body, the held-mouse mining progress and the block being placed, and feeds the particles.
import {
  AIR, BLOCKS, BREATH, DROWN_ROWS, HOTBAR, PLANK, SHARD, SHARDS, START_BLOCKS, TIMBER, TIDE_EVERY, TILE, VIEW, WORLD,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random, events = {}) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const particles = [];
  /** The cell a held mouse is working on, and how long it has been worked on. */
  const dig = { x: -1, y: -1, progress: 0 };
  const camera = { x: 0, y: 0 };
  const run = {
    mode: MODE_TITLE,
    time: 0,
    shards: 0,
    slot: 0,
    carried: { ...START_BLOCKS },
    dug: 0,
    placed: 0,
    breath: BREATH,
    tideTimer: 0,
    tideRow: WORLD.seaStart,
    rises: 0,
    message: '',
    messageTime: 0,
    cause: '',
  };
  let placeCooldown = 0;

  const sound = (name) => {
    if (typeof events.sound === 'function') events.sound(name);
  };

  function announce(text, seconds) {
    run.message = text;
    run.messageTime = seconds;
  }

  /** A fresh island, a diver on its middle and a run that has just begun. */
  function reset() {
    world.generate();
    player.spawn(Math.floor(world.width / 2));
    Object.assign(run, {
      time: 0,
      shards: 0,
      slot: 0,
      carried: { ...START_BLOCKS },
      dug: 0,
      placed: 0,
      breath: BREATH,
      tideTimer: 0,
      tideRow: world.state.seaRow,
      rises: world.state.rises,
      message: 'Six Sunshards are buried out there. The sea is already climbing.',
      messageTime: 5,
      cause: '',
    });
    dig.x = -1;
    dig.y = -1;
    dig.progress = 0;
    particles.length = 0;
    placeCooldown = 0;
    follow(1);
  }

  /** Ease the camera onto the diver, kept inside the world. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.85) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  /** How far the sea has come, from 0 at the start to 1 when it has swallowed the island's middle. */
  function progress() {
    return Math.max(0, Math.min(1, (WORLD.seaStart - world.state.seaRow) / DROWN_ROWS));
  }

  function secondsToRise() {
    return Math.max(0, TIDE_EVERY - run.tideTimer);
  }

  function spawnBreak(cx, cy, id) {
    const color = BLOCKS[id].color;
    for (let i = 0; i < 12; i += 1) {
      particles.push({
        x: cx + 0.25 + random() * 0.5,
        y: cy + 0.25 + random() * 0.5,
        vx: (random() - 0.5) * 3.6,
        vy: -random() * 3.2 - 0.5,
        life: 0.45 + random() * 0.4,
        max: 0.85,
        size: 2.5 + random() * 3,
        color,
        gravity: 18,
        glow: false,
      });
    }
  }

  function spawnSplash(cx, cy) {
    for (let i = 0; i < 16; i += 1) {
      particles.push({
        x: cx + (random() - 0.5) * 0.7,
        y: cy,
        vx: (random() - 0.5) * 4.6,
        vy: -random() * 4 - 1,
        life: 0.4 + random() * 0.5,
        max: 0.9,
        size: 2 + random() * 2.5,
        color: '#a7e6f5',
        gravity: 22,
        glow: false,
      });
    }
  }

  function spawnSparkle(cx, cy) {
    for (let i = 0; i < 26; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 0.6 + random() * 2.4;
      particles.push({
        x: cx + 0.5,
        y: cy + 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        life: 0.7 + random() * 0.7,
        max: 1.4,
        size: 2 + random() * 2.6,
        color: random() > 0.4 ? '#9ffff4' : '#ffe9a8',
        gravity: -1.5,
        glow: true,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  /** Hold the mouse on a cell: the crack grows, and at the block's hardness it breaks and is carried. */
  function digStep(dt, cell) {
    const id = world.get(cell.x, cell.y);
    if (!BLOCKS[id].breakable || !player.reaches(cell.x, cell.y)) {
      dig.progress = 0;
      dig.x = -1;
      return;
    }
    if (dig.x !== cell.x || dig.y !== cell.y) {
      dig.x = cell.x;
      dig.y = cell.y;
      dig.progress = 0;
    }
    dig.progress += dt;
    if (dig.progress < BLOCKS[id].hard) return;
    dig.progress = 0;
    const got = world.dig(cell.x, cell.y);
    if (got === AIR) return;
    run.dug += 1;
    spawnBreak(cell.x, cell.y, got);
    if (got === SHARD) {
      run.shards += 1;
      spawnSparkle(cell.x, cell.y);
      sound('collect');
      if (run.shards >= SHARDS) {
        run.cause = 'won';
        run.mode = MODE_WON;
        announce('All six Sunshards!', 3);
        sound('win');
      } else {
        announce(`Sunshard ${run.shards} of ${SHARDS}`, 2.6);
      }
      return;
    }
    if (Object.hasOwn(run.carried, got)) run.carried[got] += 1;
    // Timber comes away as a log and as two planks sawn off it, so the hotbar's planks always refill.
    if (got === TIMBER) run.carried[PLANK] += 2;
    sound('break');
  }

  /** Place the held block in an empty or flooded cell within reach; false when it cannot go there. */
  function placeBlock(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0) return false;
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    sound('place');
    return true;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);

    // The tide: one row every TIDE_EVERY seconds, forever.
    run.tideTimer += dt;
    while (run.tideTimer >= TIDE_EVERY) {
      run.tideTimer -= TIDE_EVERY;
      world.riseTide();
      run.rises = world.state.rises;
      run.tideRow = world.state.seaRow;
      announce('The tide climbs a row.', 2.4);
    }
    run.tideRow = world.state.seaRow;

    world.settle(dt);

    const wasWet = player.body.wet;
    player.update(dt, controls.move, controls.jump);
    if (!wasWet && player.inWater()) {
      spawnSplash(player.body.x + 0.4, player.body.y + 0.5);
      sound('splash');
    }

    if (player.headUnder()) {
      run.breath -= dt;
      if (run.breath <= 0) {
        run.breath = 0;
        run.cause = 'drowned';
        run.mode = MODE_LOST;
        // The last breath leaves as a stream of bubbles.
        for (let i = 0; i < 22; i += 1) {
          particles.push({
            x: player.body.x + 0.2 + random() * 0.5,
            y: player.body.y + 0.4 + random() * 0.9,
            vx: (random() - 0.5) * 1.2,
            vy: -0.8 - random() * 1.8,
            life: 0.9 + random() * 1.1,
            max: 2,
            size: 2 + random() * 3,
            color: '#cdeffb',
            gravity: -2.2,
            glow: true,
          });
        }
        sound('lose');
        updateParticles(dt);
        return;
      }
    } else if (run.breath < BREATH) {
      // Surfacing refills quickly: a dive is a risk to take, not a trap to sit out.
      run.breath = Math.min(BREATH, run.breath + dt * 3.2);
    }

    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digStep(dt, cell);
    else {
      dig.progress = 0;
      dig.x = -1;
    }
    placeCooldown = Math.max(0, placeCooldown - dt);
    if (controls.place && placeCooldown <= 0) {
      if (placeBlock(cell.x, cell.y)) placeCooldown = 0.16;
    }

    updateParticles(dt);
    follow(0.14);
  }

  reset();
  return {
    world,
    player,
    run,
    camera,
    particles,
    dig,
    reset,
    step,
    follow,
    cellAt,
    digStep,
    placeBlock,
    progress,
    secondsToRise,
    announce,
  };
}
