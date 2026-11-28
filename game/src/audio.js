// The game's whole soundtrack, synthesized: a handful of oscillators and short noise bursts, no files.
// Nothing is created until the first click or key, because browsers refuse audio before a gesture, and
// every call is wrapped so a page without WebAudio still plays the game, silently.

export function createAudio() {
  let ctx = null;
  let master = null;

  function unlock() {
    try {
      if (ctx === null) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();
    } catch {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  /** A short tone, sliding from `freq` to `to` over `dur` seconds. */
  function tone(freq, to, dur, type, gain, delay = 0) {
    if (ctx === null) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.015, dur * 0.3));
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  /** A burst of filtered noise, the same source for breaking blocks and for the splash. */
  function hiss(dur, gain, from, to, delay = 0) {
    if (ctx === null) return;
    const t0 = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(from, t0);
    band.frequency.exponentialRampToValueAtTime(Math.max(60, to), t0 + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(band);
    band.connect(amp);
    amp.connect(master);
    src.start(t0);
  }

  const SOUNDS = {
    break() {
      hiss(0.09, 0.18, 1100, 320);
      tone(190, 96, 0.07, 'square', 0.045);
    },
    place() {
      tone(150, 240, 0.07, 'triangle', 0.07);
      hiss(0.05, 0.08, 620, 300);
    },
    collect() {
      tone(700, 700, 0.09, 'sine', 0.09);
      tone(1050, 1050, 0.11, 'sine', 0.075, 0.075);
      tone(1400, 1400, 0.18, 'sine', 0.06, 0.15);
    },
    splash() {
      hiss(0.34, 0.13, 300, 1500);
      tone(240, 90, 0.18, 'sine', 0.045);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.085, i * 0.13));
      tone(1568, 1568, 0.6, 'sine', 0.05, 0.55);
    },
    lose() {
      [300, 250, 190, 130].forEach((f, i) => tone(f, f * 0.78, 0.34, 'sine', 0.095, i * 0.19));
      hiss(0.6, 0.06, 700, 120);
    },
  };

  return {
    unlock,
    /** Play a named sound; unknown names and a locked context are ignored. */
    play(name) {
      if (ctx === null) return;
      const sound = SOUNDS[name];
      if (sound === undefined) return;
      try {
        sound();
      } catch {
        // A sound must never break a run.
      }
    },
  };
}
