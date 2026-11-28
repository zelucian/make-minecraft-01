// Everything the player sees, drawn procedurally on one canvas: seeded per-block textures, a sky that
// deepens as the sea climbs, drifting clouds and distant islands, translucent water with a moving
// surface, break and splash and sparkle particles, the diver, and the HUD and the title, pause, win and
// lose screens. No image is loaded and nothing is fetched.
import {
  AIR, ANCHOR, BLOCKS, BREATH, FROND, HOTBAR, PLANK, PLAYER, RESTART_BUTTON, ROCK, SAND, SEA, SHARD, SHARDS,
  SOIL, TILE, TIDE_EVERY, TIMBER, TURF, VIEW,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { createRandom } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function channels(hex) {
  const v = Number.parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function css(c, alpha = 1) {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
}

/** A colour lightened (k > 0) or darkened (k < 0) toward white or black. */
function shade(hex, k) {
  return css(channels(hex).map((v) => v + ((k >= 0 ? 255 : 0) - v) * Math.abs(k)));
}

/** Two hex colours blended, as a css colour. */
function blend(a, b, t) {
  const x = channels(a);
  const y = channels(b);
  return css([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A stable 0..1 hash of two small integers, so cracks and scatter stay put frame to frame. */
function hash2(x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177) | 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * One block's tile, drawn once into a small canvas from its own seeded noise: turf with a ragged green
 * fringe, soil speckles and pebbles, rock with cracks, timber grain and knots, planks with seams, sand
 * with ripples, fronds, the Sunshard's faceted crystal and the anchor rock at the bottom of the world.
 */
function makeTexture(id) {
  const size = TILE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const x = canvas.getContext('2d');
  const r = createRandom(id * 7919 + 977);
  const dot = (px, py, w, h, color) => {
    x.fillStyle = color;
    x.fillRect(px, py, w, h);
  };
  const sx = () => Math.floor(r() * size);
  const sy = () => Math.floor(r() * size);

  if (id === TURF) {
    dot(0, 0, size, size, '#7c5335');
    for (let i = 0; i < 46; i += 1) dot(sx(), 6 + Math.floor(r() * (size - 6)), 2, 2, r() > 0.5 ? '#6b4529' : '#8f6440');
    for (let px = 0; px < size; px += 1) {
      const depth = 5 + Math.floor(r() * 5);
      dot(px, 0, 1, depth, r() > 0.5 ? '#57a343' : '#4a9138');
      if (r() > 0.66) dot(px, depth, 1, 2, '#3d7c2f');
    }
    dot(0, 0, size, 2, '#69bc52');
  } else if (id === SOIL) {
    dot(0, 0, size, size, '#815636');
    for (let i = 0; i < 110; i += 1) {
      const big = r() > 0.86;
      dot(sx(), sy(), big ? 3 : 2, big ? 3 : 2, r() > 0.5 ? '#70482c' : '#956643');
    }
    for (let i = 0; i < 4; i += 1) {
      const px = sx();
      const py = sy();
      dot(px, py, 4, 3, '#5f3f28');
      dot(px + 1, py + 1, 2, 1, '#a1744d');
    }
  } else if (id === ROCK) {
    dot(0, 0, size, size, '#6f7682');
    for (let i = 0; i < 130; i += 1) dot(sx(), sy(), 2, 2, r() > 0.5 ? '#626a76' : '#7d8490');
    x.strokeStyle = 'rgba(58,64,74,0.8)';
    x.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      x.beginPath();
      let px = r() * size;
      let py = r() * size;
      x.moveTo(px, py);
      for (let k = 0; k < 3; k += 1) {
        px += (r() - 0.5) * 15;
        py += (r() - 0.5) * 15;
        x.lineTo(px, py);
      }
      x.stroke();
    }
    dot(0, 0, size, 1, '#878e9a');
  } else if (id === TIMBER) {
    // A log seen end-on: growth rings around a knot, with bark down both sides.
    dot(0, 0, size, size, '#6d4a2b');
    for (let i = 0; i < 34; i += 1) dot(sx(), sy(), 2, 2, r() > 0.5 ? '#7d5834' : '#61401f');
    for (let ring = 13; ring > 2; ring -= 2.2) {
      x.strokeStyle = Math.round(ring) % 5 < 3 ? '#5e3f24' : '#7f5a35';
      x.lineWidth = 1.6;
      x.beginPath();
      x.ellipse(16, 16, ring, ring * 0.88, 0, 0, Math.PI * 2);
      x.stroke();
    }
    x.strokeStyle = '#4b3019';
    x.lineWidth = 1.5;
    x.beginPath();
    x.ellipse(16, 16, 2.2, 1.8, 0, 0, Math.PI * 2);
    x.stroke();
    dot(0, 0, 3, size, '#523619');
    dot(size - 3, 0, 3, size, '#523619');
    dot(0, 0, size, 1, '#845f3a');
  } else if (id === PLANK) {
    dot(0, 0, size, size, '#bb8b54');
    for (let i = 0; i < 70; i += 1) dot(sx(), sy(), 4, 1, r() > 0.5 ? '#c8975e' : '#ae7f4a');
    dot(0, 10, size, 2, '#7d5730');
    dot(0, 21, size, 2, '#7d5730');
    dot(11, 0, 2, 10, '#7d5730');
    dot(23, 12, 2, 9, '#7d5730');
    dot(5, 23, 2, 9, '#7d5730');
    dot(0, 0, size, 1, '#d3a066');
  } else if (id === SAND) {
    dot(0, 0, size, size, '#dfcb8f');
    for (let i = 0; i < 90; i += 1) dot(sx(), sy(), 2, 2, r() > 0.5 ? '#ceb87c' : '#efe0b2');
    x.strokeStyle = 'rgba(198,178,118,0.9)';
    x.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      const y0 = 6 + i * 9;
      x.beginPath();
      x.moveTo(0, y0);
      x.quadraticCurveTo(8, y0 - 3, 16, y0);
      x.quadraticCurveTo(24, y0 + 3, 32, y0);
      x.stroke();
    }
  } else if (id === FROND) {
    dot(0, 0, size, size, '#2d6338');
    for (let i = 0; i < 18; i += 1) {
      const rad = 3 + Math.floor(r() * 5);
      dot(sx() - rad, sy() - rad, rad * 2, rad * 2, r() > 0.5 ? '#3a7d45' : '#255029');
    }
    for (let i = 0; i < 40; i += 1) dot(sx(), sy(), 2, 2, r() > 0.5 ? '#4a9455' : '#1d4123');
  } else if (id === SHARD) {
    dot(0, 0, size, size, '#12303c');
    for (let i = 0; i < 44; i += 1) dot(sx(), sy(), 2, 2, r() > 0.5 ? '#0d2430' : '#1b4150');
    x.fillStyle = '#2fb9c9';
    x.beginPath();
    x.moveTo(16, 2);
    x.lineTo(27, 14);
    x.lineTo(21, 29);
    x.lineTo(11, 29);
    x.lineTo(5, 14);
    x.closePath();
    x.fill();
    x.fillStyle = '#7ff0e4';
    x.beginPath();
    x.moveTo(16, 5);
    x.lineTo(22, 14);
    x.lineTo(16, 23);
    x.lineTo(10, 14);
    x.closePath();
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.moveTo(15, 8);
    x.lineTo(18, 13);
    x.lineTo(15, 18);
    x.lineTo(13, 13);
    x.closePath();
    x.fill();
  } else if (id === ANCHOR) {
    dot(0, 0, size, size, '#23242b');
    for (let i = 0; i < 52; i += 1) {
      const block = 3 + Math.floor(r() * 5);
      dot(sx(), sy(), block, block, r() > 0.5 ? '#191a20' : '#33353e');
    }
  } else {
    dot(0, 0, size, size, '#3a3f48');
  }
  return canvas;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const textures = new Map();

  const clouds = [];
  const horizon = [];
  {
    const r = createRandom(20261128);
    for (let i = 0; i < 14; i += 1) {
      clouds.push({
        x: r() * 2200,
        y: 40 + r() * 230,
        w: 90 + r() * 150,
        h: 14 + r() * 20,
        speed: 3 + r() * 6,
        alpha: 0.2 + r() * 0.28,
      });
    }
    for (let i = 0; i < 26; i += 1) {
      horizon.push({ x: r() * 2400, w: 130 + r() * 230, h: 40 + r() * 85, layer: i % 2 });
    }
  }

  function texture(id) {
    let made = textures.get(id);
    if (made === undefined) {
      made = makeTexture(id);
      textures.set(id, made);
    }
    return made;
  }

  function fillRound(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.fill();
  }

  function strokeRound(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.stroke();
  }

  function panel(x, y, w, h, r = 10) {
    g.fillStyle = 'rgba(10,16,26,0.62)';
    fillRound(x, y, w, h, r);
    g.strokeStyle = 'rgba(150,200,225,0.22)';
    g.lineWidth = 1;
    strokeRound(x + 0.5, y + 0.5, w - 1, h - 1, r);
  }

  /** The sky: a gradient that deepens from daylight to a drowned indigo as the sea climbs. */
  function drawSky(game) {
    const t = game.progress();
    const gradient = g.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, blend('#74c1e8', '#0e1426', t));
    gradient.addColorStop(0.55, blend('#b9e2ee', '#2f2a4c', Math.min(1, t * 1.12)));
    gradient.addColorStop(1, blend('#e4f2f4', '#6a3a52', Math.min(1, t * 1.05)));
    g.fillStyle = gradient;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    const sunX = VIEW.width * 0.78;
    const sunY = 104;
    const glow = g.createRadialGradient(sunX, sunY, 8, sunX, sunY, 250);
    glow.addColorStop(0, `rgba(255,238,196,${0.52 - 0.34 * t})`);
    glow.addColorStop(1, 'rgba(255,238,196,0)');
    g.fillStyle = glow;
    g.fillRect(sunX - 250, sunY - 250, 500, 500);
    g.fillStyle = `rgba(255,244,214,${0.85 - 0.5 * t})`;
    g.beginPath();
    g.arc(sunX, sunY, 26, 0, Math.PI * 2);
    g.fill();
  }

  /** Two layers of distant island silhouettes, drifting slower than the world. */
  function drawHorizon(game) {
    const cam = game.camera;
    const t = game.progress();
    for (let layer = 0; layer < 2; layer += 1) {
      g.fillStyle = blend(layer === 0 ? '#3f6480' : '#2b4a66', '#141a2e', t);
      g.globalAlpha = layer === 0 ? 0.55 : 0.7;
      const parallax = layer === 0 ? 0.1 : 0.18;
      const baseY = layer === 0 ? 326 : 352;
      for (const hill of horizon) {
        if (hill.layer !== layer) continue;
        const span = 2400;
        const wx = (((hill.x - cam.x * parallax) % span) + span) % span - 220;
        if (wx > VIEW.width + 40) continue;
        g.beginPath();
        g.moveTo(wx, baseY + 60);
        g.lineTo(wx, baseY - hill.h);
        g.quadraticCurveTo(wx + hill.w / 2, baseY - hill.h - 54, wx + hill.w, baseY - hill.h * 0.68);
        g.lineTo(wx + hill.w, baseY + 60);
        g.closePath();
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function drawClouds(game, clock) {
    const cam = game.camera;
    const t = game.progress();
    for (const cloud of clouds) {
      const span = 2200;
      const wx = (((cloud.x - cam.x * 0.25 + clock * cloud.speed) % span) + span) % span - 260;
      const wy = cloud.y - cam.y * 0.16;
      if (wy < -140 || wy > VIEW.height) continue;
      g.fillStyle = `rgba(${Math.round(255 - 90 * t)},${Math.round(255 - 70 * t)},${Math.round(255 - 30 * t)},${cloud.alpha})`;
      for (let i = 0; i < 4; i += 1) {
        const squash = i % 2 === 0 ? 1 : 0.7;
        g.beginPath();
        g.ellipse(wx + i * cloud.w * 0.22, wy + (i % 2) * 6, cloud.w * 0.3 * squash, cloud.h * squash, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  function drawTiles(game) {
    const { world, camera } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR || id === SEA) continue;
        g.drawImage(texture(id), Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y));
      }
    }
  }

  /** A soft breathing halo behind every Sunshard still in the world. */
  function drawShardGlow(game, clock) {
    const cam = game.camera;
    for (const spot of game.world.state.shards) {
      const px = spot[0] * TILE - cam.x + TILE / 2;
      const py = spot[1] * TILE - cam.y + TILE / 2;
      if (px < -90 || px > VIEW.width + 90 || py < -90 || py > VIEW.height + 90) continue;
      const pulse = 0.55 + 0.45 * Math.sin(clock * 2.4 + spot[0] * 0.7);
      const radius = 52 + pulse * 12;
      const glow = g.createRadialGradient(px, py, 4, px, py, radius);
      glow.addColorStop(0, `rgba(126,250,238,${0.42 * pulse})`);
      glow.addColorStop(0.55, `rgba(80,220,220,${0.15 * pulse})`);
      glow.addColorStop(1, 'rgba(80,220,220,0)');
      g.fillStyle = glow;
      g.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    }
  }

  /** The sea: translucent cells with a bright moving line where air meets water. */
  function drawWater(game, clock) {
    const { world, camera } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));
    const row = Math.max(0, world.state.seaRow);
    g.fillStyle = 'rgba(36,112,176,0.46)';
    for (let y = Math.max(y0, row); y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) !== SEA) continue;
        g.fillRect(Math.round(x * TILE - camera.x), Math.round(y * TILE - camera.y), TILE + 1, TILE + 1);
      }
    }
    for (let y = Math.max(y0, row); y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) !== SEA) continue;
        if (world.get(x, y - 1) === SEA) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        const wave = Math.sin(x * 0.6 + clock * 2.1) * 2.2 + Math.sin(x * 1.7 - clock * 1.4) * 1.2;
        g.fillStyle = 'rgba(150,226,242,0.72)';
        g.fillRect(sx, sy + 1 + wave, TILE + 1, 3);
        g.fillStyle = 'rgba(240,255,255,0.38)';
        g.fillRect(sx, sy + 1 + wave, TILE + 1, 1);
      }
    }
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.max));
      const px = p.x * TILE - game.camera.x;
      const py = p.y * TILE - game.camera.y;
      if (px < -30 || px > VIEW.width + 30 || py < -30 || py > VIEW.height + 30) continue;
      if (p.glow) {
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = css(channels(p.color).map((v) => Math.min(255, v * 0.8)), alpha * 0.5);
        g.beginPath();
        g.arc(px, py, p.size * 2.2, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      g.fillStyle = p.color;
      g.globalAlpha = alpha;
      g.fillRect(px - p.size / 2, py - p.size / 2, p.size, p.size);
      g.globalAlpha = 1;
    }
  }

  /** The diver: hood, coat, pack and boots, with a walking bob and a facing flip. */
  function drawPlayer(game, clock) {
    const body = game.player.body;
    const cam = game.camera;
    const pw = PLAYER.width * TILE;
    const ph = PLAYER.height * TILE;
    const px = body.x * TILE - cam.x;
    const py = body.y * TILE - cam.y;

    g.save();
    g.translate(px + pw / 2, py + ph);
    g.scale(body.facing < 0 ? -1 : 1, 1);

    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.beginPath();
    g.ellipse(0, 0, pw * 0.55, 4, 0, 0, Math.PI * 2);
    g.fill();

    const step = body.onGround && Math.abs(body.vx) > 0.2 ? Math.sin(clock * 13) : 0;
    g.fillStyle = '#2a3d52';
    g.fillRect(-8, -17 + step * 2, 6, 17 - step * 2);
    g.fillRect(2, -17 - step * 2, 6, 17 + step * 2);
    g.fillStyle = '#1b2836';
    g.fillRect(-9, -4 + step * 2, 8, 4);
    g.fillRect(1, -4 - step * 2, 8, 4);

    g.fillStyle = '#8a5a3a';
    g.fillRect(-13, -37, 5, 15);
    g.fillStyle = '#3f8494';
    g.fillRect(-10, -40, 20, 24);
    g.fillStyle = '#356f7e';
    g.fillRect(-10, -24, 20, 8);
    g.fillStyle = '#d8b765';
    g.fillRect(-10, -28, 20, 3);
    g.fillStyle = '#3f8494';
    g.fillRect(6, -38, 5, 14);

    g.fillStyle = '#f0c9a0';
    g.fillRect(-7, -54, 14, 15);
    g.fillStyle = '#e8763a';
    g.fillRect(-9, -57, 18, 7);
    g.fillRect(-9, -51, 4, 11);
    g.fillStyle = '#20242c';
    g.fillRect(2, -50, 4, 4);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(3, -49, 1.5, 1.5);
    g.restore();
  }

  /** The aimed cell's outline and, while the mouse is held, the crack spreading through it. */
  function drawAim(game, mouse) {
    const cam = game.camera;
    const cell = game.cellAt(mouse.x, mouse.y);
    const id = game.world.get(cell.x, cell.y);
    if (BLOCKS[id].breakable && game.player.reaches(cell.x, cell.y)) {
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 2;
      g.strokeRect(Math.round(cell.x * TILE - cam.x) + 1, Math.round(cell.y * TILE - cam.y) + 1, TILE - 2, TILE - 2);
    }
    const work = game.dig;
    const working = game.world.get(work.x, work.y);
    if (work.progress > 0 && BLOCKS[working].breakable) {
      const amount = Math.min(1, work.progress / BLOCKS[working].hard);
      g.save();
      g.strokeStyle = `rgba(12,14,20,${0.22 + amount * 0.66})`;
      g.lineWidth = 1 + amount * 2;
      g.beginPath();
      const ox = Math.round(work.x * TILE - cam.x);
      const oy = Math.round(work.y * TILE - cam.y);
      for (let i = 0; i < 5; i += 1) {
        let cx = ox + TILE * (0.2 + 0.6 * hash2(work.x + i, work.y));
        let cy = oy + TILE * 0.5;
        g.moveTo(cx, cy);
        for (let k = 0; k < 3; k += 1) {
          cx += (hash2(work.x + i * 7 + k, work.y + k * 3) - 0.5) * TILE * 0.55 * amount;
          cy += (hash2(work.x + i * 3, work.y + k * 5) - 0.5) * TILE * 0.55 * amount;
          g.lineTo(cx, cy);
        }
      }
      g.stroke();
      g.restore();
    }
  }

  function diamond(cx, cy, r, lit) {
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r * 0.78, cy);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r * 0.78, cy);
    g.closePath();
    if (lit) {
      g.fillStyle = '#5ef0e4';
      g.fill();
      g.strokeStyle = '#bafff8';
    } else {
      g.fillStyle = 'rgba(120,160,180,0.16)';
      g.fill();
      g.strokeStyle = 'rgba(140,180,200,0.35)';
    }
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHud(game) {
    const { run } = game;

    // Sunshards, top left.
    panel(20, 18, 250, 64);
    g.textAlign = 'left';
    g.fillStyle = '#8fb4cc';
    g.font = `700 11px ${FONT}`;
    g.fillText('SUNSHARDS', 38, 38);
    g.textAlign = 'right';
    g.fillStyle = '#eaf6ff';
    g.font = `700 20px ${FONT}`;
    g.fillText(`${run.shards} / ${SHARDS}`, 250, 40);
    for (let i = 0; i < SHARDS; i += 1) diamond(46 + i * 24, 60, 8, i < run.shards);

    // The clock, top middle.
    g.textAlign = 'center';
    g.fillStyle = 'rgba(230,246,255,0.78)';
    g.font = `600 14px ${FONT}`;
    g.fillText(`TIME ${formatTime(run.time)}`, VIEW.width / 2, 40);

    // The tide gauge and its countdown, top right.
    const tx = VIEW.width - 322;
    panel(tx, 18, 302, 96);
    g.textAlign = 'left';
    g.fillStyle = '#8fb4cc';
    g.font = `700 11px ${FONT}`;
    g.fillText('THE TIDE', tx + 18, 38);
    g.textAlign = 'right';
    g.fillStyle = '#ffd9a0';
    g.font = `700 19px ${FONT}`;
    g.fillText(formatTime(game.secondsToRise()), tx + 284, 39);
    const barX = tx + 18;
    const barY = 50;
    const barW = 266;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    fillRound(barX, barY, barW, 10, 5);
    const fill = Math.max(0, Math.min(1, 1 - run.tideTimer / TIDE_EVERY));
    const gauge = g.createLinearGradient(barX, 0, barX + barW, 0);
    gauge.addColorStop(0, '#2f74b4');
    gauge.addColorStop(1, '#7fe3e6');
    g.fillStyle = gauge;
    fillRound(barX, barY, Math.max(5, barW * fill), 10, 5);
    // The gauge flares in its last seconds, so a rise never arrives unannounced.
    if (game.secondsToRise() < 4) {
      g.globalAlpha = 0.3 + 0.4 * Math.sin(run.time * 9);
      g.strokeStyle = '#ffb066';
      g.lineWidth = 2;
      strokeRound(barX - 2, barY - 2, barW + 4, 14, 6);
      g.globalAlpha = 1;
    }
    g.textAlign = 'left';
    g.fillStyle = 'rgba(190,215,232,0.85)';
    g.font = `600 12px ${FONT}`;
    g.fillText('NEXT RISE IN', barX, 82);
    g.textAlign = 'right';
    g.fillStyle = '#9fe8ea';
    g.fillText(`SEA +${run.rises} ROWS`, tx + 284, 82);

    // The hotbar, bottom middle.
    const slot = 62;
    const gap = 6;
    const total = HOTBAR.length * (slot + gap) - gap;
    const hx = (VIEW.width - total) / 2;
    const hy = VIEW.height - 84;
    HOTBAR.forEach((id, i) => {
      const x = hx + i * (slot + gap);
      const active = i === run.slot;
      g.fillStyle = active ? 'rgba(20,48,62,0.88)' : 'rgba(10,16,26,0.62)';
      fillRound(x, hy, slot, slot, 8);
      g.strokeStyle = active ? '#8ff3e8' : 'rgba(150,200,225,0.25)';
      g.lineWidth = active ? 2 : 1;
      strokeRound(x, hy, slot, slot, 8);
      g.drawImage(texture(id), x + 15, hy + 9, 32, 32);
      g.textAlign = 'left';
      g.fillStyle = 'rgba(200,224,238,0.85)';
      g.font = `600 11px ${FONT}`;
      g.fillText(String(i + 1), x + 6, hy + 16);
      g.textAlign = 'right';
      g.fillStyle = run.carried[id] > 0 ? '#ffffff' : '#ff9d9d';
      g.font = `700 12px ${FONT}`;
      g.fillText(String(run.carried[id]), x + slot - 6, hy + slot - 7);
    });

    // Breath, only while the diver's head is under or recovering from it.
    if (game.player.headUnder() || run.breath < BREATH - 0.05) {
      const bw = 320;
      const bx = (VIEW.width - bw) / 2;
      const by = VIEW.height - 126;
      panel(bx - 12, by - 26, bw + 24, 50, 8);
      const frac = Math.max(0, run.breath / BREATH);
      g.textAlign = 'left';
      g.fillStyle = '#8fb4cc';
      g.font = `700 11px ${FONT}`;
      g.fillText('BREATH', bx, by - 8);
      g.textAlign = 'right';
      g.fillStyle = frac > 0.3 ? '#bfe9f6' : '#ff9d9d';
      g.font = `600 12px ${FONT}`;
      g.fillText(`${frac.toFixed(1)}s`, bx + bw, by - 8);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      fillRound(bx, by, bw, 14, 7);
      const air = g.createLinearGradient(bx, 0, bx + bw, 0);
      air.addColorStop(0, frac > 0.3 ? '#3fbfd8' : '#ff5a5a');
      air.addColorStop(1, frac > 0.3 ? '#9ff6ff' : '#ffa070');
      g.fillStyle = air;
      fillRound(bx, by, Math.max(4, bw * frac), 14, 7);
    }

    if (run.messageTime > 0) {
      const alpha = Math.min(1, run.messageTime);
      g.font = `600 17px ${FONT}`;
      g.textAlign = 'center';
      const width = g.measureText(run.message).width;
      g.fillStyle = `rgba(10,16,26,${0.5 * alpha})`;
      fillRound(VIEW.width / 2 - width / 2 - 18, 92, width + 36, 34, 8);
      g.fillStyle = `rgba(232,248,255,${alpha})`;
      g.fillText(run.message, VIEW.width / 2, 115);
    }
  }

  function drawButton(label) {
    const b = RESTART_BUTTON;
    g.fillStyle = 'rgba(96,226,214,0.16)';
    fillRound(b.x, b.y, b.w, b.h, 12);
    g.strokeStyle = '#7fe3e6';
    g.lineWidth = 2;
    strokeRound(b.x, b.y, b.w, b.h, 12);
    g.fillStyle = '#d8fffb';
    g.font = `700 19px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 7);
  }

  function dim(alpha) {
    g.fillStyle = `rgba(5,10,18,${alpha})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(clock) {
    dim(0.58);
    g.textAlign = 'center';
    const title = g.createLinearGradient(0, 150, 0, 246);
    title.addColorStop(0, '#f2fdff');
    title.addColorStop(0.5, '#7fe3e6');
    title.addColorStop(1, '#f2c96a');
    g.fillStyle = title;
    g.font = `800 88px ${FONT}`;
    g.fillText('SHARDTIDE', VIEW.width / 2, 232);

    g.fillStyle = '#cfe8f4';
    g.font = `600 20px ${FONT}`;
    g.fillText('The sea takes the island a row at a time. Climb, and bring back the six Sunshards.', VIEW.width / 2, 286);

    g.font = `16px ${FONT}`;
    g.fillStyle = 'rgba(214,232,242,0.9)';
    const lines = [
      'A / D  or  <- / ->   walk        W  /  Space   jump, and swim up in the sea',
      'hold LEFT mouse   mine the aimed block        RIGHT mouse   place the held block',
      '1 - 6   pick a block        P   pause        R   restart',
      'Every 18 seconds the tide climbs a row: water slows you, and your breath lasts 10 seconds.',
    ];
    lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 340 + i * 28));

    g.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 2.4);
    g.fillStyle = '#ffffff';
    g.font = `700 22px ${FONT}`;
    g.fillText('CLICK  OR  PRESS  SPACE  TO  START', VIEW.width / 2, 500);
    g.globalAlpha = 1;
  }

  function drawPause() {
    dim(0.55);
    g.textAlign = 'center';
    g.fillStyle = '#eaf6ff';
    g.font = `800 46px ${FONT}`;
    g.fillText('PAUSED', VIEW.width / 2, 330);
    g.font = `18px ${FONT}`;
    g.fillStyle = 'rgba(214,232,242,0.9)';
    g.fillText('P or Space to go on   -   R to start over', VIEW.width / 2, 376);
  }

  function drawWin(run, best) {
    dim(0.62);
    panel(VIEW.width / 2 - 300, 150, 600, 434, 18);
    g.textAlign = 'center';
    const title = g.createLinearGradient(0, 190, 0, 250);
    title.addColorStop(0, '#fff6d8');
    title.addColorStop(1, '#f0c66a');
    g.fillStyle = title;
    g.font = `800 52px ${FONT}`;
    g.fillText('SIX SUNSHARDS', VIEW.width / 2, 236);
    g.fillStyle = '#cfe8f4';
    g.font = `17px ${FONT}`;
    g.fillText('The island holds, and the sea keeps climbing behind you.', VIEW.width / 2, 280);

    g.fillStyle = '#8ff3e8';
    g.font = `700 44px ${FONT}`;
    g.fillText(formatTime(run.time), VIEW.width / 2, 348);
    g.fillStyle = 'rgba(200,224,238,0.85)';
    g.font = `15px ${FONT}`;
    g.fillText('TIME TAKEN', VIEW.width / 2, 376);
    g.fillText(`${run.dug} blocks mined   -   ${run.placed} blocks placed`, VIEW.width / 2, 414);
    if (best > 0) g.fillText(`Best time ${formatTime(best)}`, VIEW.width / 2, 442);
    drawButton('PLAY  AGAIN   (R)');
  }

  function drawLose(run) {
    dim(0.66);
    panel(VIEW.width / 2 - 300, 150, 600, 434, 18);
    g.textAlign = 'center';
    g.fillStyle = '#ff9a9a';
    g.font = `800 60px ${FONT}`;
    g.fillText('DROWNED', VIEW.width / 2, 240);
    g.fillStyle = '#cfe8f4';
    g.font = `17px ${FONT}`;
    g.fillText('Your breath ran out under the rising sea.', VIEW.width / 2, 284);
    g.fillStyle = '#8ff3e8';
    g.font = `700 40px ${FONT}`;
    g.fillText(formatTime(run.time), VIEW.width / 2, 350);
    g.fillStyle = 'rgba(200,224,238,0.85)';
    g.font = `15px ${FONT}`;
    g.fillText('SURVIVED', VIEW.width / 2, 378);
    g.fillText(`${run.shards} of ${SHARDS} Sunshards found   -   ${run.dug} blocks mined`, VIEW.width / 2, 418);
    drawButton('TRY  AGAIN   (R)');
  }

  /** Paint one whole frame for `game` in its mode; `best` is the fastest run kept, 0 for none. */
  function draw(game, mouse, best) {
    const clock = game.run.time + 0.6;
    drawSky(game);
    drawHorizon(game);
    drawClouds(game, clock);
    drawTiles(game);
    drawShardGlow(game, clock);
    drawWater(game, clock);
    drawParticles(game);
    drawPlayer(game, clock);

    // A soft vignette settles the world's edges without touching the HUD.
    const vignette = g.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 1.0,
    );
    vignette.addColorStop(0, 'rgba(4,8,16,0)');
    vignette.addColorStop(1, 'rgba(4,8,16,0.4)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    const { run } = game;
    if (run.mode === MODE_PLAY || run.mode === MODE_PAUSED) {
      if (run.mode === MODE_PLAY) drawAim(game, mouse);
      drawHud(game);
      if (run.mode === MODE_PAUSED) drawPause();
    } else if (run.mode === MODE_TITLE) {
      drawTitle(clock);
    } else if (run.mode === MODE_WON) {
      drawWin(run, best);
    } else if (run.mode === MODE_LOST) {
      drawLose(run);
    }

    if (run.mode === MODE_PLAY && game.player.headUnder()) {
      g.fillStyle = 'rgba(30,92,142,0.16)';
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  return { draw };
}
