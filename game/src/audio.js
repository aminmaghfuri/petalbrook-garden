// Tiny WebAudio synth: every sound is made here, no audio files are shipped.
// Sounds start only after the player's first gesture, as browsers require.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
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
function noise(seconds, volume, lowpass = 1200) {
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
  source.start();
}

export const sfx = {
  plant() { blip(320, 180, 0.12, 0.16); noise(0.08, 0.05, 900); },
  water() { noise(0.28, 0.14, 1600); blip(500, 300, 0.18, 0.05); },
  harvest() { blip(660, 880, 0.1, 0.14); blip(880, 1320, 0.14, 0.12, 0.08); },
  coin() { blip(990, 990, 0.07, 0.12); blip(1320, 1320, 0.12, 0.12, 0.07); },
  shovel() { noise(0.12, 0.1, 700); blip(200, 120, 0.1, 0.08); },
  click() { blip(700, 700, 0.05, 0.08); },
  error() { blip(160, 110, 0.16, 0.12); },
  rain() { noise(0.5, 0.06, 2400); },
  day() { blip(440, 660, 0.18, 0.1); blip(660, 880, 0.2, 0.1, 0.15); },
  season() { blip(523, 523, 0.12, 0.12); blip(659, 659, 0.12, 0.12, 0.11); blip(784, 784, 0.2, 0.12, 0.22); },
};

/** Unlock audio on the first pointer or key gesture. */
export function unlockAudio() {
  audio();
}
