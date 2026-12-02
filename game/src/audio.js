// Tiny WebAudio synth: every sound is made here, no audio files are shipped.
// Sounds start only after the player's first gesture, as browsers require.
// The background music is a gentle pentatonic loop over a C–Am–F–G bass,
// also synthesized — it starts with the first gesture and stays silent
// while muted, and it never starts in screenshot mode (no gesture there),
// so the screenshots are pixel-identical with or without it.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (musicGain) musicGain.gain.value = value ? 0 : 1;
}
export function isMuted() {
  return muted;
}

function audio() {
  if (ctx === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A short sine blip sliding from `from` Hz to `to` Hz. */
function blip(from, to, seconds, volume, when = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A soft noise burst, for water and rustling. */
function noise(seconds, volume, lowpass = 1200, when = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(ac.currentTime + when);
}

export const sfx = {
  plant() { blip(392, 523, 0.09, 0.08); blip(320, 180, 0.12, 0.14); noise(0.08, 0.05, 900); },
  water() { noise(0.35, 0.13, 1600); noise(0.2, 0.08, 2400, 0.12); blip(500, 300, 0.18, 0.05); },
  harvest() { blip(660, 880, 0.1, 0.14); blip(880, 1320, 0.14, 0.12, 0.08); blip(1320, 1760, 0.12, 0.1, 0.16); },
  coin() { blip(990, 990, 0.07, 0.12); blip(1320, 1320, 0.12, 0.12, 0.07); blip(1760, 1760, 0.06, 0.06, 0.14); },
  sell() { blip(784, 784, 0.09, 0.12); blip(1046, 1046, 0.1, 0.12, 0.08); blip(1318, 1318, 0.16, 0.12, 0.16); },
  refill() { blip(300, 600, 0.15, 0.08); blip(450, 900, 0.15, 0.07, 0.1); },
  shovel() { noise(0.12, 0.1, 700); blip(200, 120, 0.1, 0.08); blip(120, 80, 0.1, 0.09, 0.05); },
  click() { blip(700, 700, 0.05, 0.08); },
  error() { blip(160, 110, 0.16, 0.12); blip(110, 90, 0.12, 0.08, 0.1); },
  rain() { noise(0.5, 0.06, 2400); noise(0.4, 0.04, 3000, 0.15); noise(0.3, 0.03, 1800, 0.3); },
  day() { blip(440, 660, 0.18, 0.1); blip(660, 880, 0.2, 0.1, 0.15); },
  season() { blip(523, 523, 0.12, 0.12); blip(659, 659, 0.12, 0.12, 0.11); blip(784, 784, 0.2, 0.12, 0.22); blip(1046, 1046, 0.2, 0.12, 0.33); },
  fanfare() { blip(523, 523, 0.14, 0.12); blip(659, 659, 0.14, 0.12, 0.12); blip(784, 784, 0.14, 0.12, 0.24); blip(1046, 1046, 0.3, 0.12, 0.36); },
  /** A soft two-note chime for an incoming notification. Mute silences it. */
  notify() { blip(880, 880, 0.08, 0.07); blip(1174, 1174, 0.12, 0.06, 0.07); },
};

// ---- Background music -----------------------------------------------------
// 16 eighth-notes in C major pentatonic, one bar of C–Am–F–G bass under it.
// A lookahead scheduler (every 120 ms, 350 ms ahead) keeps the loop steady;
// while muted it advances the clock without playing, so unmuting lands
// mid-phrase instead of firing a burst of backlogged notes.

const MUSIC_STEP = 0.3;
const MELODY = [
  523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25,
  659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 0,
];
const BASS = { 0: 130.81, 4: 110.0, 8: 174.61, 12: 98.0 };
let musicGain = null;
let musicTimer = null;
let musicStep = 0;
let nextStepTime = 0;

function musicNote(freq, when, seconds, volume, type) {
  if (!ctx || !musicGain) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(volume, when + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + seconds);
  osc.connect(gain).connect(musicGain);
  osc.start(when);
  osc.stop(when + seconds + 0.05);
}

function scheduleMusic() {
  if (!ctx || ctx.state === 'suspended') return;
  // The clock may have jumped while the tab was hidden: never play catch-up.
  if (nextStepTime < ctx.currentTime - 0.1) nextStepTime = ctx.currentTime + 0.05;
  while (nextStepTime < ctx.currentTime + 0.35) {
    if (!muted) {
      const freq = MELODY[musicStep];
      if (freq) musicNote(freq, nextStepTime, 0.55, 0.045, 'triangle');
      const bass = BASS[musicStep];
      if (bass) musicNote(bass, nextStepTime, 1.1, 0.05, 'sine');
    }
    musicStep = (musicStep + 1) % MELODY.length;
    nextStepTime += MUSIC_STEP;
  }
}

/** Start the music loop (once). Called from unlockAudio, so only after a gesture. */
export function startMusic() {
  const ac = audio();
  if (!ac || musicTimer !== null) return;
  if (!musicGain) {
    musicGain = ac.createGain();
    musicGain.gain.value = muted ? 0 : 1;
    musicGain.connect(ac.destination);
  }
  nextStepTime = ac.currentTime + 0.1;
  musicStep = 0;
  musicTimer = setInterval(scheduleMusic, 120);
}

/** Unlock audio on the first pointer or key gesture, and start the music. */
export function unlockAudio() {
  audio();
  startMusic();
}
