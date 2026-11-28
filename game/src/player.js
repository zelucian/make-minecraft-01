// The diver: a box that walks, jumps and swims through the block grid, stopped by solid cells on each
// axis in turn, slowed by the sea, and the reach and overlap tests for the cell the mouse points at.
//
// Jumps are forgiving on purpose: a press is remembered for a moment (a jump buffer) and still fires a
// moment after the diver has walked off a ledge (coyote time), so building at the lip of a tower is not
// a guess. Holding the key does not bounce on landing.
import { PLAYER, SEA } from './config.js';

/** How long after leaving the ground a jump still fires, in seconds. */
const COYOTE = 0.1;
/** How long a jump press is remembered before the diver is able to use it, in seconds. */
const JUMP_BUFFER = 0.12;

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, wet: false };
  let sinceGround = 1;
  let jumpBuffer = 0;
  let jumpWasDown = false;

  function spawn(column) {
    body.x = column + 0.5 - PLAYER.width / 2;
    body.y = world.topAt(column) - PLAYER.height - 0.01;
    body.vx = 0;
    body.vy = 0;
    body.onGround = true;
    body.wet = false;
    body.facing = 1;
    sinceGround = 0;
    jumpBuffer = 0;
    jumpWasDown = false;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) {
        if (world.solid(cx, cy)) return true;
      }
    }
    return false;
  }

  /** Whether any of the diver's box is in the sea: that is what slows them and what feeds the breath meter. */
  function inWater() {
    const cx = Math.floor(body.x + PLAYER.width / 2);
    if (world.isSea(cx, Math.floor(body.y + PLAYER.height - 0.2))) return true;
    return world.isSea(cx, Math.floor(body.y + 0.3));
  }

  /** Whether the diver's head is under, which is when breath runs out. */
  function headUnder() {
    return world.isSea(Math.floor(body.x + PLAYER.width / 2), Math.floor(body.y + 0.16));
  }

  /**
   * Advance one step with `move` (-1, 0 or 1) and `jump` held; returns whether the diver is in the sea.
   * In water the body sinks slowly and swims up while jump is held, so the sea is a place to work for a
   * while rather than a wall.
   */
  function update(dt, move, jump) {
    const wet = inWater();
    body.wet = wet;

    jumpBuffer = jump && !jumpWasDown ? JUMP_BUFFER : Math.max(0, jumpBuffer - dt);
    jumpWasDown = jump;

    const speed = wet ? PLAYER.speed * 0.55 : PLAYER.speed;
    body.vx = move * speed;
    if (move !== 0) body.facing = move;

    if (wet) {
      body.vy += PLAYER.gravity * PLAYER.waterDrag * dt;
      if (jump) body.vy -= PLAYER.swimRise * dt;
      body.vy = Math.max(-PLAYER.swimSpeed, Math.min(body.vy, 2.8));
      body.onGround = false;
      jumpBuffer = 0;
    } else {
      if (jumpBuffer > 0 && (body.onGround || sinceGround < COYOTE)) {
        body.vy = -PLAYER.jump;
        jumpBuffer = 0;
        body.onGround = false;
      }
      body.vy = Math.min(body.vy + PLAYER.gravity * dt, 32);
    }

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else body.y = Math.ceil(ny);
      body.vy = 0;
    }

    // A block that fell onto the diver: rise out of it rather than stay stuck inside.
    let guard = 0;
    while (blocked(body.x, body.y) && guard < 10) {
      body.y -= 0.2;
      guard += 1;
    }
    body.x = Math.max(0, Math.min(world.width - PLAYER.width, body.x));
    body.y = Math.max(0, Math.min(world.height - PLAYER.height - 0.01, body.y));
    sinceGround = body.onGround ? 0 : sinceGround + dt;
    return wet;
  }

  /** Whether a cell is within the hand's reach of the diver's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the diver's box (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, inWater, headUnder, reaches, overlaps };
}
