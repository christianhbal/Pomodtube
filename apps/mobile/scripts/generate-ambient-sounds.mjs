// Genera loops ambientales sintéticos (WAV mono 22.05 kHz) sin dependencias.
// Cada archivo se empalma con un crossfade al inicio para que suene continuo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../assets/sounds');
const SR = 22050;
const FADE_SECONDS = 1;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function whiteNoise(length, rnd) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) out[i] = rnd() * 2 - 1;
  return out;
}

function brownNoise(length, rnd) {
  const out = new Float32Array(length);
  let value = 0;
  for (let i = 0; i < length; i += 1) {
    value = value * 0.996 + (rnd() * 2 - 1) * 0.05;
    out[i] = value;
  }
  return out;
}

function pinkNoise(length, rnd) {
  const out = new Float32Array(length);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return out;
}

function biquadCoefficients(type, frequency, q) {
  const w0 = (2 * Math.PI * frequency) / SR;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  let b0;
  let b1;
  let b2;

  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = (1 - cos) / 2;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = (1 + cos) / 2;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  }

  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;

  return {
    b0: b0 / a0,
    b1: b1 / a0,
    b2: b2 / a0,
    a1: a1 / a0,
    a2: a2 / a0,
  };
}

function filter(input, type, frequency, q = 0.7) {
  const { b0, b1, b2, a1, a2 } = biquadCoefficients(type, frequency, q);
  const out = new Float32Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < input.length; i += 1) {
    const x0 = input[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }

  return out;
}

function addLayer(target, source, gain, envelope) {
  for (let i = 0; i < target.length; i += 1) {
    const amount = envelope ? envelope(i / SR) : 1;
    target[i] += source[i] * gain * amount;
  }
}

function normalize(target, peak = 0.9) {
  let max = 0;
  for (let i = 0; i < target.length; i += 1) {
    const value = Math.abs(target[i]);
    if (value > max) max = value;
  }
  if (max === 0) return target;
  const scale = peak / max;
  for (let i = 0; i < target.length; i += 1) target[i] *= scale;
  return target;
}

function loopify(input, length, fadeLength) {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    if (i < fadeLength) {
      const t = i / fadeLength;
      const fadeIn = Math.sin((t * Math.PI) / 2);
      const fadeOut = Math.cos((t * Math.PI) / 2);
      out[i] = input[i] * fadeIn + input[length + i] * fadeOut;
    } else {
      out[i] = input[i];
    }
  }
  return out;
}

function writeWav(filePath, samples) {
  const bytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + bytes);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + bytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(SR, 24);
  buffer.writeUInt32LE(SR * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(bytes, 40);

  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(value * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

function makeRain(seconds, heavy) {
  const n = Math.round(seconds * SR);
  const fade = FADE_SECONDS * SR;
  const total = n + fade;
  const out = new Float32Array(total);

  const rnd = mulberry32(heavy ? 202 : 101);
  const broad = filter(whiteNoise(total, rnd), 'bandpass', heavy ? 1350 : 2100, 0.32);
  const body = filter(whiteNoise(total, rnd), 'lowpass', heavy ? 950 : 1300, 0.65);
  const air = filter(whiteNoise(total, rnd), 'highpass', heavy ? 2800 : 3400, 0.7);
  const low = filter(brownNoise(total, rnd), 'lowpass', heavy ? 220 : 170, 0.7);
  const motion = filter(whiteNoise(total, rnd), 'lowpass', 35, 0.6);
  normalize(motion, 1);

  addLayer(out, broad, heavy ? 0.95 : 0.9, (t) => 0.9 + 0.1 * Math.sin((2 * Math.PI * t) / 5));
  addLayer(out, body, heavy ? 0.8 : 0.55);
  addLayer(out, air, heavy ? 0.26 : 0.2);
  addLayer(out, low, heavy ? 0.65 : 0.42);
  addLayer(out, motion, heavy ? 0.22 : 0.16);

  normalize(out, 0.9);
  return loopify(out, n, fade);
}

function makeStorm(seconds) {
  const n = Math.round(seconds * SR);
  const fade = FADE_SECONDS * SR;
  const total = n + fade;
  const out = new Float32Array(total);

  const rain = makeModelessHeavyRain(total);
  addLayer(out, rain, 0.8);

  const windRnd = mulberry32(303);
  const windLow = filter(whiteNoise(total, windRnd), 'bandpass', 320, 0.8);
  const windMid = filter(whiteNoise(total, windRnd), 'bandpass', 720, 1.2);
  addLayer(out, windLow, 0.55, (t) => 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 7 + 0.4));
  addLayer(out, windMid, 0.25, (t) => 0.45 + 0.55 * Math.sin((2 * Math.PI * t) / 5 + 1.2));

  const thunderRnd = mulberry32(404);
  const rumbleSource = filter(
    filter(brownNoise(total, thunderRnd), 'lowpass', 130, 0.75),
    'lowpass',
    75,
    0.7,
  );
  const crackSource = filter(whiteNoise(total, thunderRnd), 'bandpass', 260, 0.6);

  const thunderEvents = [
    { at: 2.7, gain: 1, decay: 1.25 },
    { at: 8.1, gain: 0.68, decay: 1.05 },
  ];

  for (const event of thunderEvents) {
    for (let i = 0; i < total; i += 1) {
      const dt = i / SR - event.at;
      if (dt < 0 || dt > 4.2) continue;
      const attack = Math.min(1, dt / 0.22);
      const decay = Math.exp(-Math.max(0, dt - 0.22) / event.decay);
      const roll = 0.72 + 0.28 * Math.sin(dt * 5.2 + 0.6);
      const env = attack * decay * roll;
      const crack = dt < 0.7 ? (1 - dt / 0.7) * 0.22 : 0;
      out[i] += (rumbleSource[i] * event.gain + crackSource[i] * event.gain * crack) * env;
    }
  }

  normalize(out, 0.9);
  return loopify(out, n, fade);
}

function makeModelessHeavyRain(total) {
  const rnd = mulberry32(515);
  const out = new Float32Array(total);
  const broad = filter(whiteNoise(total, rnd), 'bandpass', 1450, 0.34);
  const body = filter(whiteNoise(total, rnd), 'lowpass', 900, 0.65);
  const low = filter(brownNoise(total, rnd), 'lowpass', 210, 0.7);
  addLayer(out, broad, 0.9, (t) => 0.88 + 0.12 * Math.sin((2 * Math.PI * t) / 4.5));
  addLayer(out, body, 0.72);
  addLayer(out, low, 0.62);
  return normalize(out, 0.9);
}

function makeWind() {
  const seconds = 12;
  const n = seconds * SR;
  const fade = FADE_SECONDS * SR;
  const total = n + fade;
  const out = new Float32Array(total);
  const rnd = mulberry32(606);

  const low = filter(pinkNoise(total, rnd), 'lowpass', 260, 0.75);
  const main = filter(whiteNoise(total, rnd), 'bandpass', 470, 0.75);
  const whistle = filter(whiteNoise(total, rnd), 'bandpass', 1250, 2.4);
  const air = filter(whiteNoise(total, rnd), 'bandpass', 2100, 0.6);

  addLayer(out, low, 0.75, (t) => 0.7 + 0.3 * Math.sin((2 * Math.PI * t) / 6 + 0.2));
  addLayer(out, main, 0.9, (t) => {
    const a = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 12 + 1.1);
    const b = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 4 + 0.3);
    return 0.28 + 0.55 * a + 0.2 * b;
  });
  addLayer(out, whistle, 0.22, (t) => {
    const a = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 6 + 2.2);
    return Math.pow(a, 2.4);
  });
  addLayer(out, air, 0.18, (t) => 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 12 + 2.7));

  normalize(out, 0.88);
  return loopify(out, n, fade);
}

function makeOcean() {
  const seconds = 12;
  const n = seconds * SR;
  const fade = FADE_SECONDS * SR;
  const total = n + fade;
  const out = new Float32Array(total);
  const rnd = mulberry32(707);

  const surf = filter(pinkNoise(total, rnd), 'lowpass', 900, 0.7);
  const foam = filter(whiteNoise(total, rnd), 'bandpass', 1150, 0.5);
  const foamHigh = filter(whiteNoise(total, rnd), 'highpass', 2400, 0.7);
  const low = filter(brownNoise(total, rnd), 'lowpass', 160, 0.7);

  const swellAt = (t) => {
    const phase = ((t % 6) + 6) % 6 / 6;
    const peak = 0.6;
    return phase < peak
      ? Math.pow(phase / peak, 1.8)
      : Math.pow(Math.max(0, 1 - (phase - peak) / (1 - peak)), 1.35);
  };
  const slow = (t) => 0.86 + 0.14 * Math.sin((2 * Math.PI * t) / 12 - 0.9);

  addLayer(out, surf, 1, (t) => (0.16 + 0.84 * swellAt(t)) * slow(t));
  addLayer(out, foam, 0.32, (t) => Math.pow(Math.max(0, swellAt(t - 0.12)), 3.4) * slow(t));
  addLayer(out, foamHigh, 0.1, (t) => Math.pow(Math.max(0, swellAt(t - 0.12)), 4.6));
  addLayer(out, low, 0.72, (t) => (0.35 + 0.65 * swellAt(t)) * slow(t));

  normalize(out, 0.88);
  return loopify(out, n, fade);
}

function makeWhiteNoise() {
  const seconds = 8;
  const n = seconds * SR;
  const fade = FADE_SECONDS * SR;
  const total = n + fade;
  const out = new Float32Array(total);
  const rnd = mulberry32(808);

  const white = filter(whiteNoise(total, rnd), 'lowpass', 6200, 0.65);
  const soft = filter(pinkNoise(total, rnd), 'lowpass', 1800, 0.7);
  addLayer(out, white, 0.9);
  addLayer(out, soft, 0.35);

  normalize(out, 0.86);
  return loopify(out, n, fade);
}

const sounds = [
  ['rain.wav', () => makeRain(10, false)],
  ['heavy-rain.wav', () => makeRain(10, true)],
  ['storm.wav', () => makeStorm(14)],
  ['wind.wav', () => makeWind()],
  ['ocean.wav', () => makeOcean()],
  ['white-noise.wav', () => makeWhiteNoise()],
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, generate] of sounds) {
  const samples = normalize(generate(), 0.9);
  const filePath = path.join(OUT_DIR, name);
  writeWav(filePath, samples);
  let peak = 0;
  let energy = 0;
  for (const value of samples) {
    peak = Math.max(peak, Math.abs(value));
    energy += value * value;
  }
  const rms = Math.sqrt(energy / samples.length);
  const sizeKb = Math.round(fs.statSync(filePath).size / 1024);
  console.log(
    `${name}: ${samples.length / SR}s, ${sizeKb} KB, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}`,
  );
}
