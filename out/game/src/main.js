// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, paused, won and lost screens, with a restart button and R.
//
// ?seed=N fixes the island. ?shot=title|play|end (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, RESTART_BUTTON, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const game = createGame(createRandom(seed), { sound: (name) => audio.play(name) });
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function insideButton(point) {
  return (
    point.x >= RESTART_BUTTON.x &&
    point.x <= RESTART_BUTTON.x + RESTART_BUTTON.w &&
    point.y >= RESTART_BUTTON.y &&
    point.y <= RESTART_BUTTON.y + RESTART_BUTTON.h
  );
}

function startRun() {
  audio.unlock();
  game.reset();
  game.run.mode = MODE_PLAY;
}

function runShot(name) {
  const best = stageShot(name, game);
  const mouse = { x: VIEW.width * 0.57, y: VIEW.height * 0.46 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function finish() {
    if (game.run.mode === MODE_WON && (best === 0 || game.run.time < best)) {
      best = Math.floor(game.run.time);
      try {
        window.localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Storage can be off: the best time then lasts this visit only.
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const presses = input.takePresses();
    const { run } = game;

    let restarted = false;
    for (const point of presses) {
      if (run.mode === MODE_TITLE) restarted = true;
      else if (run.mode !== MODE_PLAY && insideButton(point)) restarted = true;
      if (restarted) break;
    }
    if (restarted) startRun();
    else if (actions & ACTION_RESTART && (run.mode === MODE_WON || run.mode === MODE_LOST || run.mode === MODE_PAUSED)) startRun();
    else if (actions & ACTION_CONFIRM) {
      if (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST) startRun();
      else if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
      else if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    }

    while (accumulator >= STEP) {
      const before = run.mode;
      game.step(STEP, {
        move: input.move(),
        jump: input.jump(),
        slot: input.takeSlot(),
        dig: input.mouse.left,
        place: input.mouse.right,
        mouse: input.mouse,
      });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY) finish();
      accumulator -= STEP;
    }

    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  window.addEventListener('pointerdown', () => audio.unlock());
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
