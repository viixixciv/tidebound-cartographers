// audio.js — tiny synthesized cues (WebAudio, no assets, no network).
// Every cue is optional polish; the game is fully readable muted.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur = 0.12, type = 'sine', gain = 0.05, when = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  } catch {
    // Audio is decoration; never let it break a turn.
  }
}

export function playCue(name) {
  if (name === 'move') tone(330, 0.08, 'triangle', 0.03);
  else if (name === 'attack') { tone(180, 0.1, 'square', 0.035); tone(120, 0.14, 'square', 0.03, 0.05); }
  else if (name === 'lock') { tone(523, 0.16, 'sine', 0.05); tone(784, 0.22, 'sine', 0.05, 0.1); }
  else if (name === 'phase') { tone(196, 0.3, 'sine', 0.045); tone(147, 0.36, 'sine', 0.04, 0.12); }
  else if (name === 'hurt') tone(140, 0.16, 'sawtooth', 0.03);
  else if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'sine', 0.05, i * 0.13));
  else if (name === 'lose') [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.045, i * 0.16));
  else if (name === 'select') tone(440, 0.05, 'triangle', 0.02);
  else if (name === 'denied') tone(110, 0.12, 'square', 0.025);
}
