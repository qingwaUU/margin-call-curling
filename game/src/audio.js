// audio.js — every sound is synthesized with WebAudio: stone rumble, granite clack,
// brush swish, and a soft newsroom bell for the hammer. No audio files, no network.

let ctx = null, master = null, muted = false, rumble = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Granite meeting granite: a short filtered knock whose pitch rises with the impact.
export function clack(strength) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(620 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(240, t + 0.09);
  gain.gain.setValueAtTime(0.12 + strength * 0.5, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.16);
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
  src.buffer = noiseBuffer(0.08);
  bp.type = "bandpass"; bp.frequency.value = 2400 + strength * 2200; bp.Q.value = 1.1;
  ng.gain.setValueAtTime(strength * 0.35, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  src.connect(bp).connect(ng).connect(master);
  src.start(t);
}

// The low pebble rumble under a sliding stone; call setRumble(speed) each frame.
export function setRumble(speedRatio) {
  if (!ctx || muted) return;
  if (speedRatio <= 0.02) {
    if (rumble) { try { rumble.src.stop(); } catch (e) { /* already stopped */ } rumble = null; }
    return;
  }
  if (!rumble) {
    const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = noiseBuffer(2); src.loop = true;
    lp.type = "lowpass"; lp.frequency.value = 320;
    gain.gain.value = 0;
    src.connect(lp).connect(gain).connect(master);
    src.start();
    rumble = { src, gain, lp };
  }
  const t = ctx.currentTime;
  rumble.gain.gain.setTargetAtTime(Math.min(0.20, speedRatio * 0.22), t, 0.08);
  rumble.lp.frequency.setTargetAtTime(220 + speedRatio * 520, t, 0.08);
}

// Brush work: a breathy swish while sweeping.
export function swish() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = noiseBuffer(0.22);
  bp.type = "bandpass"; bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1700, t + 0.18); bp.Q.value = 0.8;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.10, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  src.connect(bp).connect(gain).connect(master);
  src.start(t);
}

// Two soft bells when the hammer changes hands; one low note for a blank end.
export function bell(notes) {
  if (!ctx || muted) return;
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.22;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "triangle"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.75);
  });
}
