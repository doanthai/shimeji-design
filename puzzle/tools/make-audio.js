#!/usr/bin/env node
/*
 * Hide & Seek audio: every sound effect and music loop is synthesized here, from code. No samples, no
 * recordings, no third-party loops, so the studio owns 100% of it (nothing to license, credit or get claimed).
 * Deterministic: the same script always writes the same sound.
 *
 * SFX "cute cosmic": round mallet tones (kalimba / marimba / vibraphone), bubbly pitch glides ("pip", "bwip",
 * "plop") and quick grace notes, all in D major pentatonic (D E F# A B).
 * Music v3 "cosmic": D Lydian (adds the dreamy G#), supersaw nebula pads, a gliding space lead singing a written
 * theme, a star arpeggiator, deep sub, risers and falling stars. Lydian contains the pentatonic, so SFX stay in tune.
 *
 *   node tools/make-audio.js                 → audio/*.mp3 + audio/manifest.json (web prototype)
 *   node tools/make-audio.js --wav <dir>     → also 16-bit WAV masters
 *   node tools/make-audio.js --android ../../../hideseek/src/main/assets/hideseek/audio
 *                                            → also Ogg Vorbis for the Android module (hs_*.ogg)
 *
 * Needs ffmpeg with libmp3lame. Music loops are rendered as one exact period (the echo/reverb tail is folded
 * back onto the start); the MP3 adds a little pre/post roll and manifest.json gives loopStart/loopEnd in seconds.
 * The Android music .ogg is that exact period with nothing around it, so it can loop back to back: Vorbis has no
 * encoder delay, and the end padding is trimmed by the last page's granule position (set here to the exact length).
 */
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const { execFileSync } = require("child_process");

const SR = 44100, TAU = Math.PI * 2;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const dB = (d) => Math.pow(10, d / 20);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- buffers ----------
class Track {
  constructor(sec) { this.n = Math.ceil(sec * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); }
  /** Add a mono voice at time t0 (s), equal-power pan -1..1. */
  mix(t0, mono, gain = 1, pan = 0) {
    const s = Math.round(t0 * SR), a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a), gr = gain * Math.sin(a);
    for (let i = 0; i < mono.length; i++) { const j = s + i; if (j < 0 || j >= this.n) continue; this.L[j] += mono[i] * gl; this.R[j] += mono[i] * gr; }
  }
  add(o, gain = 1) { for (let i = 0; i < Math.min(this.n, o.n); i++) { this.L[i] += o.L[i] * gain; this.R[i] += o.R[i] * gain; } }
  peak() { let p = 0; for (let i = 0; i < this.n; i++) p = Math.max(p, Math.abs(this.L[i]), Math.abs(this.R[i])); return p; }
  normalize(peakDb) { const k = dB(peakDb) / (this.peak() || 1); for (let i = 0; i < this.n; i++) { this.L[i] *= k; this.R[i] *= k; } return this; }
  /** Cut trailing silence (below -60 dB of the peak) and fade the last 8 ms. */
  trim() {
    const th = this.peak() * dB(-60); let end = this.n;
    while (end > 1 && Math.abs(this.L[end - 1]) < th && Math.abs(this.R[end - 1]) < th) end--;
    end = Math.min(this.n, end + Math.round(0.01 * SR));
    this.L = this.L.slice(0, end); this.R = this.R.slice(0, end); this.n = end;
    const f = Math.min(end, Math.round(0.008 * SR));
    for (let i = 0; i < f; i++) { const g = i / f; this.L[end - 1 - i] *= g; this.R[end - 1 - i] *= g; }
    return this;
  }
}
const env = (t, a, d) => (t < a ? t / a : 1) * Math.exp(-(t - Math.min(t, a)) * d);
function fadeTail(out, sec = 0.02) { const f = Math.min(out.length, Math.round(sec * SR)); for (let i = 0; i < f; i++) out[out.length - 1 - i] *= i / f; return out; }

// ---------- voices (mono) ----------
/**
 * Mallet: kalimba / marimba. Fundamental + the tuned 4th-harmonic "bar" overtone (fast decay) + a soft octave,
 * and a 2 ms tine click. Round and friendly, no clang. hold = seconds before the faster release (melody notes).
 */
function mallet(f, o = {}) {
  const dur = o.dur || 1.2, dec = o.dec || 3.4, bright = o.bright ?? 0.3, hold = o.hold || 0, r = rng(o.seed || 3);
  const out = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, rel = hold && t > hold ? Math.exp(-(t - hold) * 9) : 1;
    out[i] = rel * (Math.sin(TAU * f * t) * env(t, 0.002, dec)
      + bright * Math.sin(TAU * 4 * f * t) * env(t, 0.001, dec * 4.5)
      + 0.12 * Math.sin(TAU * 2 * f * t) * env(t, 0.002, dec * 2)
      + (t < 0.003 ? (r() * 2 - 1) * 0.06 * (1 - t / 0.003) : 0));
  }
  return fadeTail(out);
}
/** Vibraphone lead: mallet body with the motor tremolo that gives the dreamy "space" shimmer. */
function vibes(f, o = {}) {
  const hold = o.hold || 0.5, dur = hold + 0.9, dec = o.dec || 1.1, trem = o.trem ?? 0.22, ph = o.phase || 0;
  const out = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, rel = t > hold ? Math.exp(-(t - hold) * 7) : 1;
    const tr = 1 - trem * (0.5 + 0.5 * Math.sin(TAU * 5.4 * t + ph));
    out[i] = rel * tr * (Math.sin(TAU * f * t) * env(t, 0.004, dec) + 0.22 * Math.sin(TAU * 4 * f * t) * env(t, 0.001, dec * 6) + 0.07 * Math.sin(TAU * 3 * f * t) * env(t, 0.002, dec * 3));
  }
  return fadeTail(out);
}
/** Bubble: sine glide f0 → f1 ("pip" up, "plop" down). wob = cartoon wobble depth in semitones. */
function bloop(f0, f1, o = {}) {
  const dur = o.dur || 0.12, dec = o.dec || 30, glide = o.glide || 0.03, wob = o.wob || 0, wobHz = o.wobHz || 9, h2 = o.h2 || 0;
  const out = new Float32Array(Math.round(dur * SR)); let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, f = (f1 + (f0 - f1) * Math.exp(-t / glide)) * Math.pow(2, wob * Math.sin(TAU * wobHz * t) / 12);
    ph += TAU * f / SR;
    out[i] = (Math.sin(ph) + h2 * Math.sin(2 * ph)) * env(t, o.attack || 0.003, dec);
  }
  return fadeTail(out, 0.008);
}
/** Warm pad voice: anti-aliased saw (polyBLEP) through a slowly breathing low-pass (Chamberlin SVF). */
function padVoice(f, dur, o = {}) {
  const att = o.attack || 1.4, rel = o.release || 2, cutoff = o.cutoff || 1100, cents = o.cents || 0, ph0 = o.phase || 0;
  const ff = f * Math.pow(2, cents / 1200), dt = ff / SR, total = dur + rel, out = new Float32Array(Math.round(total * SR));
  let p = ph0 / TAU % 1, low = 0, band = 0;
  const blep = (t) => t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const a = t < att ? Math.sin((t / att) * Math.PI / 2) ** 2 : t < dur ? 1 : Math.cos(Math.min(1, (t - dur) / rel) * Math.PI / 2) ** 2;
    const saw = 2 * p - 1 - blep(p); p += dt; if (p >= 1) p -= 1;
    const fc = cutoff * (1 + 0.3 * Math.sin(TAU * 0.09 * t + ph0)) * (0.6 + 0.4 * a), F = 2 * Math.sin(Math.PI * Math.min(fc, SR / 7) / SR);
    low += F * band; const high = saw - low - 1.1 * band; band += F * high;
    out[i] = low * a;
  }
  return out;
}
function bass(f, dur, o = {}) {
  const att = o.attack || 0.03, dec = o.dec || 0.8, out = new Float32Array(Math.round((dur + 0.4) * SR));
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, a = (t < att ? t / att : 1) * (0.55 + 0.45 * Math.exp(-t * dec)) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.4) : 1);
    out[i] = (Math.sin(TAU * f * t) + 0.25 * Math.sin(TAU * 2 * f * t) + 0.08 * Math.sin(TAU * 3 * f * t)) * a;
  }
  return out;
}
/** Airy noise swell through a sweeping band-pass. */
function whoosh(dur, fFrom, fTo, o = {}) {
  const out = new Float32Array(Math.round(dur * SR)), r = rng(o.seed || 11), q = o.q || 0.7;
  let low = 0, band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, x = t / dur, f = fFrom * Math.pow(fTo / fFrom, x), F = 2 * Math.sin(Math.PI * f / SR);
    const w = r() * 2 - 1; low += F * band; const high = w - low - q * band; band += F * high;
    out[i] = band * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 2;
  }
  return out;
}
/** A few tiny high mallet twinkles (pentatonic, harmonic, so they sparkle without clanging). */
function sparkle(tr, t0, span, count, gain, seed) {
  const r = rng(seed), P = [86, 88, 90, 93, 95, 98];
  for (let k = 0; k < count; k++) tr.mix(t0 + r() * span, mallet(mtof(P[(r() * P.length) | 0]), { dur: 0.5, dec: 9, bright: 0.15 }), gain * (0.6 + r() * 0.4), r() * 1.4 - 0.7);
}

// ---------- effects (in place, stereo) ----------
/** Freeverb (Jezar) with pre-delay and a darker wet path. */
function reverb(tr, o = {}) {
  const room = o.room ?? 0.84, damp = (o.damp ?? 0.55) * 0.4, wet = o.wet ?? 0.3, dry = o.dry ?? 1, width = o.width ?? 1;
  const pre = Math.round((o.pre ?? 0.02) * SR), fb = room * 0.28 + 0.7, CT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], AT = [556, 441, 341, 225];
  const side = (spread) => ({ c: CT.map((n) => ({ b: new Float32Array(n + spread), i: 0, s: 0 })), a: AT.map((n) => ({ b: new Float32Array(n + spread), i: 0 })) });
  const run = (S, x) => {
    let out = 0;
    for (const c of S.c) { const y = c.b[c.i]; c.s = y * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; if (++c.i >= c.b.length) c.i = 0; out += y; }
    for (const a of S.a) { const y = a.b[a.i]; const o2 = -out + y; a.b[a.i] = out + y * 0.5; if (++a.i >= a.b.length) a.i = 0; out = o2; }
    return out;
  };
  const SL = side(0), SRt = side(23), w1 = wet * (width / 2 + 0.5), w2 = wet * ((1 - width) / 2);
  const pd = new Float32Array(pre + 1); let pi = 0, hl = 0, hr = 0;
  for (let i = 0; i < tr.n; i++) {
    const x = pd[pi]; pd[pi] = (tr.L[i] + tr.R[i]) * 0.015; if (++pi > pre) pi = 0;
    let l = run(SL, x), r = run(SRt, x);
    hl += 0.45 * (l - hl); hr += 0.45 * (r - hr); l = hl; r = hr; // high-cut on the wet signal
    tr.L[i] = l * w1 + r * w2 + tr.L[i] * dry; tr.R[i] = r * w1 + l * w2 + tr.R[i] * dry;
  }
  return tr;
}
/** Ping-pong echo with a darkening feedback path (the "space" in cosmic). */
function pingpong(tr, o = {}) {
  const d = Math.round((o.time || 0.4) * SR), fb = o.fb ?? 0.42, mix = o.mix ?? 0.35, lp = o.lp ?? 0.35;
  const bl = new Float32Array(d), br = new Float32Array(d); let i0 = 0, yl = 0, yr = 0;
  for (let i = 0; i < tr.n; i++) {
    const el = bl[i0], er = br[i0];
    yl += lp * (el - yl); yr += lp * (er - yr);
    bl[i0] = tr.L[i] * 0.5 + tr.R[i] * 0.5 + yr * fb; br[i0] = yl * fb;
    tr.L[i] += el * mix; tr.R[i] += er * mix;
    if (++i0 >= d) i0 = 0;
  }
  return tr;
}

// ---------- music v3 "cosmic" ----------
// D Lydian (D E F# G# A B C#): the raised 4th (G#) is the classic "wonder / outer space" colour, and the mode
// still holds all of D major pentatonic, so every SFX stays in tune over the music.
const CH = { // root in the sub; pads voiced from the 3rd up; arp = chord tones for the 16th-note sequencer
  D: { bass: 38, pad: [57, 61, 64, 66], arp: [62, 66, 69, 73, 76, 78] }, // Dmaj9
  ED: { bass: 38, pad: [56, 59, 64, 66], arp: [64, 68, 71, 74, 76, 80] }, // E/D: the Lydian lift
  Bm: { bass: 35, pad: [57, 61, 62, 66], arp: [59, 62, 66, 69, 73, 74] }, // Bm9
  G: { bass: 43, pad: [59, 61, 62, 66], arp: [59, 62, 66, 67, 73, 74] }, // Gmaj7(#11)
  Em: { bass: 40, pad: [59, 62, 66, 67], arp: [59, 62, 64, 66, 71, 74] }, // Em9
  A: { bass: 45, pad: [57, 59, 64, 69], arp: [57, 64, 69, 71, 76, 81] }, // Asus2
};
// Note names → MIDI. Melody bars: [note, start in 8ths, length in 8ths].
const N = { A4: 69, B4: 71, Cs5: 73, D5: 74, E5: 76, Fs5: 78, Gs5: 80, A5: 81, B5: 83, Cs6: 85, D6: 86, E6: 88 };
/** Hub "Nebula": 4 phrases of 4 bars. Call (rises A–D–E, floats on F#), Lydian lift (G#), answer higher, home. */
const HUB = {
  bpm: 76, chords: ["D", "ED", "Bm", "G", "D", "ED", "Em", "A"], // each chord 2 bars → 16 bars
  arpShape: [0.2, 0.3, 0.4, 0.5, 0.7, 0.8, 0.9, 1, 1, 1, 0.9, 0.85, 0.7, 0.55, 0.4, 0.28], // arp filter opens and closes over the loop
  melody: [
    [["A4", 0, 2], ["D5", 2, 2], ["E5", 4, 4]], [["Fs5", 0, 6], ["E5", 6, 2]],
    [["Gs5", 0, 4], ["Fs5", 4, 2], ["E5", 6, 2]], [["B4", 0, 8]],
    [["A4", 0, 2], ["D5", 2, 2], ["E5", 4, 2], ["Fs5", 6, 2]], [["A5", 0, 6], ["Fs5", 6, 2]],
    [["E5", 0, 4], ["Cs5", 4, 2], ["D5", 6, 2]], [["E5", 0, 8]],
    [["Fs5", 0, 2], ["A5", 2, 2], ["B5", 4, 4]], [["A5", 0, 4], ["Fs5", 4, 4]],
    [["Gs5", 0, 2], ["B5", 2, 2], ["Cs6", 4, 4]], [["B5", 0, 8]],
    [["B5", 0, 4], ["A5", 4, 2], ["Fs5", 6, 2]], [["E5", 0, 6], ["D5", 6, 2]],
    [["E5", 0, 8]], [],
  ],
};
/** Game "Orbit": a slower, sparser tune with a bar of space after each phrase, so it never pulls focus. */
const GAME = {
  bpm: 62, chords: ["D", "G", "D", "ED", "Bm", "G", "Em", "A"],
  arpShape: [0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.6, 0.6, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35, 0.3],
  melody: [
    [["Fs5", 0, 8]], [["E5", 0, 4], ["D5", 4, 4]], [["B4", 0, 8]], [],
    [["Fs5", 0, 4], ["A5", 4, 4]], [["Gs5", 0, 8]], [["E5", 0, 8]], [],
    [["D5", 0, 4], ["E5", 4, 4]], [["Fs5", 0, 8]], [["E5", 0, 4], ["Cs5", 4, 4]], [["D5", 0, 8]],
    [["B4", 0, 4], ["D5", 4, 4]], [["E5", 0, 8]], [["A4", 0, 8]], [],
  ],
};

/** Saw oscillator (polyBLEP) as a reusable stepper. */
function sawOsc(f, phase = 0) {
  let p = phase % 1; const dt = f / SR;
  const blep = (t) => t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0;
  return () => { const v = 2 * p - 1 - blep(p); p += dt; if (p >= 1) p -= 1; return v; };
}
/** Supersaw nebula pad: 5 detuned saws per note spread across the stereo field (uses padVoice's filtered saw). */
function nebulaPad(tr, t0, notes, dur, gain, o = {}) {
  const r = rng(o.seed || 1);
  for (const m of notes) for (const [c, pan] of [[-14, -0.85], [-6, -0.4], [0, 0], [6, 0.4], [14, 0.85]])
    tr.mix(t0, padVoice(mtof(m), dur, { attack: o.attack || 1.5, release: o.release || 2.5, cutoff: o.cutoff || 1400, cents: c + (r() - 0.5) * 4, phase: r() * TAU }), gain, pan);
}
/** Star arp: saw pluck with a snappy low-pass envelope (cutoff = base · shape), the sequencer of space music. */
function starPluck(f, o = {}) {
  const dur = o.dur || 0.32, base = o.cutoff || 1200, out = new Float32Array(Math.round(dur * SR)), osc = sawOsc(f, o.phase || 0);
  let low = 0, band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, fc = Math.min(SR / 7, base * (0.6 + 3 * Math.exp(-t * 28))), F = 2 * Math.sin(Math.PI * fc / SR);
    low += F * band; const high = osc() - low - 0.7 * band; band += F * high; // a little resonance = "zap"
    out[i] = low * env(t, 0.002, o.dec || 9);
  }
  return fadeTail(out, 0.01);
}
/**
 * Space lead: soft synth-flute (few harmonics) that glides in from the previous note (portamento), with a
 * delayed vibrato. from = previous frequency (or null for a little scoop up).
 */
function spaceLead(f, hold, o = {}) {
  const from = o.from || f * 0.97, glide = o.glide || 0.07, att = o.attack || 0.035, rel = 0.45, cents = o.cents || 0;
  const out = new Float32Array(Math.round((hold + rel + 0.05) * SR)), k = Math.pow(2, cents / 1200); let ph = o.phase || 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, vib = Math.min(1, Math.max(0, (t - 0.28) / 0.4)) * 0.0065 * Math.sin(TAU * 5.1 * t);
    const fi = f * k * Math.pow(from / f, Math.exp(-t / glide)) * (1 + vib);
    ph += TAU * fi / SR;
    const a = (t < att ? t / att : 1) * (0.8 + 0.2 * Math.exp(-t * 2)) * (t > hold ? Math.exp(-(t - hold) * 7) : 1);
    out[i] = a * (Math.sin(ph) + 0.32 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph) + 0.04 * Math.sin(4 * ph));
  }
  return fadeTail(out);
}
/** Deep sub: pure sine, slow in and out. */
function sub(f, dur) {
  const out = new Float32Array(Math.round((dur + 0.8) * SR));
  for (let i = 0; i < out.length; i++) { const t = i / SR, a = Math.min(1, t / 0.25) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.8) : 1); out[i] = Math.sin(TAU * f * t) * a; }
  return out;
}
function padChord(tr, t0, notes, dur, gain, o = {}) { // (also used by the win / lose jingles)
  const r = rng(o.seed || 1);
  for (const m of notes) for (const [c, pan] of [[-8, -0.6], [0, 0], [8, 0.6]])
    tr.mix(t0, padVoice(mtof(m), dur, { ...o, cents: c + (r() - 0.5) * 3, phase: r() * TAU }), gain, pan);
}
/** Render [loop + tail] with fx, then fold the tail onto the start so the loop repeats with no seam. */
function renderLoop(sec, tail, echo, verb, build) {
  const dry = new Track(sec + tail), send = new Track(sec + tail);
  build(dry, send);
  pingpong(send, echo);
  dry.add(send);
  reverb(dry, verb);
  const L = Math.round(sec * SR), out = new Track(sec);
  for (let i = 0; i < L; i++) { out.L[i] = dry.L[i]; out.R[i] = dry.R[i]; }
  for (let i = L; i < dry.n; i++) { const j = (i - L) % L; out.L[j] += dry.L[i]; out.R[j] += dry.R[i]; }
  return out;
}
/** The lead line: glides from the note before (unless there was a rest), a chorus pair, and a quiet octave "shimmer". */
function leadLine(send, song, e8, gain, seed) {
  const r = rng(seed); let prev = null, prevEnd = -1;
  song.melody.forEach((bar, b) => bar.forEach(([nm, s, len]) => {
    const start = b * 8 + s, t = start * e8 + (r() - 0.5) * 0.01, f = mtof(N[nm]), hold = len * e8 - 0.03;
    const from = prev && start - prevEnd <= 0 ? prev : null, v = gain * (0.92 + r() * 0.16);
    send.mix(t, spaceLead(f, hold, { from, cents: -5, phase: r() * TAU }), v, -0.22);
    send.mix(t, spaceLead(f, hold, { from, cents: 5, phase: r() * TAU }), v, 0.22);
    send.mix(t, spaceLead(f * 2, hold, { from: from && from * 2, attack: 0.25 }), v * 0.12, (r() - 0.5) * 0.8);
    prev = f; prevEnd = start + len;
  }));
}
/** Shared bed: nebula pads, sub, star arp (16ths or 8ths), risers into each phrase, falling stars. */
function cosmicBed(dry, send, song, o) {
  const beat = 60 / song.bpm, bar = beat * 4, r = rng(o.seed);
  song.chords.forEach((c, k) => {
    const ch = CH[c], t = k * bar * 2;
    nebulaPad(dry, t, ch.pad, bar * 2 - 0.1, o.pad, { attack: o.padAttack, release: 2.6, cutoff: o.padCutoff, seed: 10 + k });
    nebulaPad(dry, t, [ch.pad[3] + 12], bar * 2 - 0.1, o.pad * 0.55, { attack: 2.5, release: 3, cutoff: 4800, seed: 30 + k }); // high air
    dry.mix(t, sub(mtof(ch.bass), bar * 2 - 0.2), o.sub, 0);
    dry.mix(t, sub(mtof(ch.bass + 12), bar * 2 - 0.2), o.sub * 0.3, 0);
    const steps = o.arp16 ? 16 : 8, step = bar / steps, pattern = o.arp16 ? [0, 2, 4, 5, 3, 1, 2, 4] : [0, 3, 1, 4, 2, 5, 3, 1];
    for (let b2 = 0; b2 < 2; b2++) {
      const shape = song.arpShape[k * 2 + b2];
      for (let s = 0; s < steps; s++) {
        const m = ch.arp[pattern[(s + b2 * 3) % pattern.length]] + (o.arp16 && s % 8 >= 6 ? 12 : 0);
        const acc = s % (o.arp16 ? 4 : 2) === 0 ? 1 : 0.62;
        send.mix(t + b2 * bar + s * step, starPluck(mtof(m), { cutoff: 700 + 2600 * shape, dec: o.arp16 ? 10 : 6, dur: o.arp16 ? 0.3 : 0.5 }), o.arp * acc * (0.6 + 0.4 * shape), s % 2 ? 0.5 : -0.5);
      }
    }
    if (k % 2 === 1) dry.mix(t + bar * 2 - beat * 2, whoosh(beat * 2, 300, 7000, { q: 1.4, seed: 60 + k }), o.riser, 0); // riser into the next phrase
    for (let s = 0; s < o.stars; s++) { // falling stars: a high twinkle with a tiny downward glide
      const at = t + r() * bar * 2, m = [86, 88, 90, 93, 95, 98][(r() * 6) | 0];
      send.mix(at, mallet(mtof(m), { dur: 0.7, dec: 7, bright: 0.12 }), o.star * (0.6 + r() * 0.4), r() * 1.6 - 0.8);
      send.mix(at + 0.02, bloop(mtof(m) * 1.02, mtof(m) * 0.94, { dur: 0.25, dec: 12, glide: 0.1 }), o.star * 0.25, r() * 1.6 - 0.8);
    }
  });
}

/** "Nebula" (hub / world map): 76 BPM. Space lead sings the theme over a 16th-note star arp, supersaw pads and sub. */
function musicHub() {
  const song = HUB, beat = 60 / song.bpm, bar = beat * 4, sec = song.chords.length * 2 * bar;
  return renderLoop(sec, 10, { time: beat * 0.75, fb: 0.42, mix: 0.32, lp: 0.28 }, { room: 0.9, damp: 0.55, wet: 0.34, pre: 0.03 }, (dry, send) => {
    cosmicBed(dry, send, song, { seed: 76, pad: 0.016, padAttack: 1.2, padCutoff: 1700, sub: 0.11, arp16: true, arp: 0.05, riser: 0.05, stars: 3, star: 0.045 });
    leadLine(send, song, beat / 2, 0.15, 761);
  });
}
/** "Orbit" (puzzle screens): 62 BPM, no beat. Slow 8th-note arp far away, long pads, a sparse floating tune. */
function musicGame() {
  const song = GAME, beat = 60 / song.bpm, bar = beat * 4, sec = song.chords.length * 2 * bar;
  return renderLoop(sec, 12, { time: beat * 1.5, fb: 0.45, mix: 0.36, lp: 0.25 }, { room: 0.93, damp: 0.6, wet: 0.42, pre: 0.04 }, (dry, send) => {
    cosmicBed(dry, send, song, { seed: 62, pad: 0.016, padAttack: 2.2, padCutoff: 1300, sub: 0.1, arp16: false, arp: 0.034, riser: 0.035, stars: 4, star: 0.045 });
    leadLine(send, song, beat / 2, 0.12, 621);
  });
}

// ---------- sound effects ----------
const FOUND = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95]; // D5 … B6: each Shimeji found rings one step higher
const below = (m) => FOUND[Math.max(0, FOUND.indexOf(m) - 1)] - (FOUND.indexOf(m) === 0 ? 3 : 0);
function sfxTrack(sec, build, fx = {}) {
  const tr = new Track(sec + (fx.tail ?? 1.2));
  build(tr);
  if (fx.echo) pingpong(tr, fx.echo);
  if (fx.wet !== 0) reverb(tr, { room: fx.room ?? 0.78, damp: 0.6, wet: fx.wet ?? 0.14, dry: 1, pre: 0.012 });
  return tr;
}
const SFX = {
  // board: bubbly, short, never tiring
  mark: { peak: -13, mk: () => sfxTrack(0.08, (t) => t.mix(0, bloop(620, 1080, { dur: 0.075, dec: 42, glide: 0.014, h2: 0.08 }), 1), { wet: 0.05, tail: 0.25 }) },
  pickup: { peak: -14, mk: () => sfxTrack(0.13, (t) => { // Pick up, ~120 ms: a soft "lift" as a drag starts
    t.mix(0, bloop(330, 560, { dur: 0.13, dec: 16, glide: 0.05, h2: 0.15, attack: 0.012 }), 1, 0);
    t.mix(0, whoosh(0.12, 900, 2400, { q: 1.1, seed: 21 }), 0.08, 0);
  }, { wet: 0.05, tail: 0.25 }) },
  erase: { peak: -15, mk: () => sfxTrack(0.08, (t) => t.mix(0, bloop(980, 560, { dur: 0.075, dec: 44, glide: 0.016 }), 1), { wet: 0.05, tail: 0.25 }) },
  // Match success, ~350 ms: grace note → mallet + "bwip" + one twinkle; a short space echo after.
  ...Object.fromEntries(FOUND.map((m, k) => [`found${k + 1}`, { peak: -5, mk: () => sfxTrack(0.35, (t) => {
    t.mix(0, mallet(mtof(below(m)), { dur: 0.12, dec: 22, bright: 0.25 }), 0.45, -0.15); // grace note
    t.mix(0.04, mallet(mtof(m), { dur: 0.6, dec: 8, bright: 0.32, hold: 0.3 }), 1, 0);
    t.mix(0.04, vibes(mtof(m + 12), { hold: 0.08, dec: 7, trem: 0.3 }), 0.14, 0.2);
    t.mix(0.05, bloop(mtof(m) * 0.75, mtof(m) * 1.5, { dur: 0.1, dec: 30, glide: 0.03 }), 0.15, 0.1); // "bwip"
    sparkle(t, 0.1, 0.12, 1, 0.08, 300 + k);
  }, { echo: { time: 0.15, fb: 0.18, mix: 0.12 }, wet: 0.1, tail: 0.6 }) }])),
  // Combo, ~600 ms (3rd, 4th, 5th+ quick find in a row): a bright run up and a ringing top note, higher each level.
  ...Object.fromEntries([[86, 88, 90, 93], [88, 90, 93, 95], [90, 93, 95, 98]].map((run, k) => [`combo${k + 1}`, { peak: -4, mk: () => sfxTrack(0.6, (t) => {
    run.forEach((m, j) => {
      const last = j === run.length - 1, at = j * 0.06;
      t.mix(at, mallet(mtof(m), { dur: last ? 0.8 : 0.2, dec: last ? 5 : 14, bright: 0.3, hold: last ? 0.45 : 0 }), last ? 0.9 : 0.6, -0.45 + j * 0.3);
      if (last) t.mix(at, vibes(mtof(m), { hold: 0.35, dec: 4, trem: 0.35 }), 0.3, 0);
    });
    t.mix(0.12, bloop(mtof(run[0]) * 0.5, mtof(run[3]), { dur: 0.22, dec: 14, glide: 0.06 }), 0.18, 0); // whoosh-up "bwiip"
    sparkle(t, 0.2, 0.3, 3, 0.1, 350 + k);
  }, { echo: { time: 0.12, fb: 0.2, mix: 0.12 }, wet: 0.12, tail: 0.6 }) }])),
  wrong: { peak: -9, mk: () => sfxTrack(0.3, (t) => { // cartoon "uh-oh", soft, ~250 ms
    t.mix(0, bloop(mtof(69) * 1.03, mtof(69), { dur: 0.11, dec: 16, glide: 0.015, h2: 0.25, attack: 0.006 }), 0.9, -0.1);
    t.mix(0.085, bloop(mtof(66), mtof(66) * 0.86, { dur: 0.17, dec: 15, glide: 0.08, h2: 0.25, wob: 0.3, wobHz: 11, attack: 0.008 }), 1, 0.1);
  }, { wet: 0.06, tail: 0.3 }) },
  rule: { peak: -13, mk: () => sfxTrack(0.3, (t) => { // "hm?": two little bubbles stepping down
    t.mix(0, bloop(900, 760, { dur: 0.09, dec: 32, glide: 0.02 }), 1, -0.15);
    t.mix(0.1, bloop(720, 600, { dur: 0.12, dec: 26, glide: 0.03 }), 0.9, 0.15);
  }, { wet: 0.06, tail: 0.3 }) },
  hint: { peak: -8, mk: () => sfxTrack(0.8, (t) => { // magic: a quick glissando up, a "bwip", twinkles
    t.mix(0, whoosh(0.55, 1200, 6000, { q: 1.3 }), 0.12, 0);
    [74, 76, 78, 81, 83, 86, 88].forEach((m, k) => t.mix(k * 0.035, mallet(mtof(m), { dur: 0.4, dec: 8, bright: 0.25 }), 0.4 + k * 0.05, -0.5 + k * 0.16));
    t.mix(0.26, bloop(mtof(86), mtof(93), { dur: 0.16, dec: 18, glide: 0.04 }), 0.2, 0.3);
    sparkle(t, 0.3, 0.35, 3, 0.1, 401);
  }, { echo: { time: 0.16, fb: 0.25, mix: 0.18 }, wet: 0.16 }) },
  undo: { peak: -14, mk: () => sfxTrack(0.1, (t) => t.mix(0, bloop(1050, 620, { dur: 0.1, dec: 30, glide: 0.03 }), 1), { wet: 0.06, tail: 0.3 }) },
  // UI
  tap: { peak: -12, mk: () => sfxTrack(0.07, (t) => t.mix(0, bloop(480, 880, { dur: 0.07, dec: 40, glide: 0.012, h2: 0.12 }), 1), { wet: 0.04, tail: 0.2 }) },
  sheet: { peak: -16, mk: () => sfxTrack(0.4, (t) => {
    t.mix(0, whoosh(0.36, 400, 2600, { q: 0.9 }), 1, 0);
    t.mix(0.2, bloop(500, 900, { dur: 0.09, dec: 30, glide: 0.02 }), 0.25, 0);
  }, { wet: 0.08, tail: 0.3 }) },
  // results: the win jingle quotes the music motif (F#–A–B–A … D)
  win: { peak: -2, mk: () => sfxTrack(2.4, (t) => {
    [[78, 0], [81, 0.11], [83, 0.18], [81, 0.25], [86, 0.4]].forEach(([m, at], k) => {
      t.mix(at, mallet(mtof(m), { dur: k === 4 ? 1.8 : 0.6, dec: k === 4 ? 2 : 5, bright: 0.32 }), 0.75, -0.3 + k * 0.15);
      t.mix(at, vibes(mtof(m + 12), { hold: k === 4 ? 1 : 0.1, dec: 2, trem: 0.3 }), 0.18, 0.3 - k * 0.15);
    });
    t.mix(0.4, bloop(mtof(74), mtof(98), { dur: 0.3, dec: 10, glide: 0.08 }), 0.15, 0); // big "bwiiip"
    padChord(t, 0.4, [62, 66, 69, 73, 76], 1.1, 0.04, { attack: 0.05, release: 1.3, cutoff: 2200, seed: 9 });
    t.mix(0.4, bass(mtof(50), 1.1), 0.3, 0);
    [[93, 0.62], [98, 0.74]].forEach(([m, at]) => t.mix(at, mallet(mtof(m), { dur: 1.2, dec: 3, bright: 0.2 }), 0.3, at > 0.7 ? 0.4 : -0.4));
    sparkle(t, 0.5, 1.2, 6, 0.12, 501);
  }, { echo: { time: 0.21, fb: 0.32, mix: 0.22 }, wet: 0.2, room: 0.85, tail: 1.8 }) },
  lose: { peak: -8, mk: () => sfxTrack(1.4, (t) => { // gentle cartoon "aww": three steps down and a wobbly slide
    [[71, 0], [69, 0.16], [66, 0.32]].forEach(([m, at], k) => t.mix(at, mallet(mtof(m), { dur: 0.5, dec: 6, bright: 0.25 }), 0.7, -0.2 + k * 0.2));
    t.mix(0.5, bloop(mtof(62), mtof(57), { dur: 0.9, dec: 2.6, glide: 0.4, h2: 0.2, wob: 0.4, wobHz: 6, attack: 0.02 }), 0.75, 0);
    padChord(t, 0.5, [59, 62, 66], 0.7, 0.025, { attack: 0.2, release: 1, cutoff: 900, seed: 13 });
  }, { wet: 0.16, tail: 1.2 }) },
  ...Object.fromEntries([81, 86, 90].map((m, k) => [`star${k + 1}`, { peak: -6, mk: () => sfxTrack(0.5, (t) => {
    t.mix(0, bloop(mtof(m) * 0.7, mtof(m), { dur: 0.08, dec: 30, glide: 0.02 }), 0.3, 0); // pop in
    t.mix(0.03, mallet(mtof(m), { dur: 1, dec: 3.4, bright: 0.35 }), 1, -0.3 + k * 0.3);
    sparkle(t, 0.08, 0.25, 2, 0.12, 600 + k);
  }, { wet: 0.16 }) }])),
  reward: { peak: -7, mk: () => sfxTrack(0.9, (t) => { // "bling-bling"
    t.mix(0, mallet(mtof(88), { dur: 0.6, dec: 5, bright: 0.35 }), 0.85, -0.25);
    t.mix(0.08, mallet(mtof(93), { dur: 1.4, dec: 2.2, bright: 0.35 }), 0.85, 0.25); // rings to ~900 ms
    t.mix(0.08, bloop(mtof(81), mtof(93), { dur: 0.12, dec: 22, glide: 0.03 }), 0.15, 0);
    sparkle(t, 0.12, 0.3, 3, 0.1, 701);
  }, { wet: 0.16 }) },
};

// ---------- output ----------
function wav(tr, file) {
  const n = tr.n, buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  const q = (x) => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (let i = 0; i < n; i++) { buf.writeInt16LE(q(tr.L[i]), 44 + i * 4); buf.writeInt16LE(q(tr.R[i]), 46 + i * 4); }
  fs.writeFileSync(file, buf);
}
const mp3 = (src, dst, kbps) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-c:a", "libmp3lame", "-b:a", `${kbps}k`, dst]);
// libvorbis when this ffmpeg has it, else ffmpeg's own Vorbis encoder (about 128k MP3 quality at -q:a 6).
const VORBIS = /\blibvorbis\b/.test(execFileSync("ffmpeg", ["-hide_banner", "-encoders"]).toString()) ? ["libvorbis"] : ["vorbis", "-strict", "-2"];
const CRC = Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
function ogg(src, dst, q, samples) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", src, "-c:a", ...VORBIS, "-q:a", `${q}`, "-map_metadata", "-1", dst]);
  // The encoder rounds the length up to a whole block; the last page's granule position says how many samples are
  // real, so point it at the exact length (then the loop seam is sample-exact) and re-sign the page.
  const b = fs.readFileSync(dst); let at = 0, last = -1;
  while (at + 27 <= b.length && b.toString("latin1", at, at + 4) === "OggS") {
    const segs = b[at + 26]; let len = 27 + segs; for (let k = 0; k < segs; k++) len += b[at + 27 + k];
    last = at; at += len;
  }
  if (last < 0 || b.readBigInt64LE(last + 6) <= BigInt(samples)) return;
  const segs = b[last + 26]; let len = 27 + segs; for (let k = 0; k < segs; k++) len += b[last + 27 + k];
  b.writeBigInt64LE(BigInt(samples), last + 6); b.writeUInt32LE(0, last + 22);
  let crc = 0; for (let k = last; k < last + len; k++) crc = ((crc << 8) ^ CRC[((crc >>> 24) ^ b[k]) & 255]) >>> 0;
  b.writeUInt32LE(crc, last + 22); fs.writeFileSync(dst, b);
}

const args = process.argv.slice(2), opt = (k) => (args.includes(k) ? path.resolve(args[args.indexOf(k) + 1]) : null);
const wavDir = opt("--wav"), andDir = opt("--android");
const outDir = path.resolve(__dirname, "..", "audio"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hs-audio-"));
for (const d of [outDir, wavDir, andDir]) if (d) fs.mkdirSync(d, { recursive: true });
const manifest = { sampleRate: SR, music: {}, sfx: Object.keys(SFX) };

for (const [name, s] of Object.entries(SFX)) {
  const tr = s.mk().normalize(s.peak).trim(), w = path.join(tmp, name + ".wav");
  wav(tr, w); mp3(w, path.join(outDir, name + ".mp3"), 96);
  if (wavDir) fs.copyFileSync(w, path.join(wavDir, `hs_${name}.wav`));
  if (andDir) ogg(w, path.join(andDir, `hs_${name}.ogg`), 5, tr.n);
  console.log(`sfx   ${name.padEnd(8)} ${(tr.n / SR).toFixed(2)}s`);
}
for (const [name, make] of [["hub", musicHub], ["game", musicGame]]) {
  const t0 = Date.now(), loop = make().normalize(-4.5), PRE = 0.25, POST = 0.4;
  const pre = Math.round(PRE * SR), post = Math.round(POST * SR), web = new Track((loop.n + pre + post) / SR);
  for (let i = 0; i < web.n; i++) { const j = (i - pre + loop.n * 4) % loop.n; web.L[i] = loop.L[j]; web.R[i] = loop.R[j]; }
  const w = path.join(tmp, name + ".wav"); wav(web, w); mp3(w, path.join(outDir, `music_${name}.mp3`), 128);
  if (wavDir || andDir) { // exact period, for gapless Android looping
    const lw = path.join(wavDir || tmp, `hs_music_${name}.wav`); wav(loop, lw);
    if (andDir) ogg(lw, path.join(andDir, `hs_music_${name}.ogg`), 6, loop.n);
  }
  manifest.music[name] = { file: `music_${name}.mp3`, loopStart: PRE, loopEnd: +(PRE + loop.n / SR).toFixed(6) };
  console.log(`music ${name.padEnd(8)} ${(loop.n / SR).toFixed(2)}s loop (${Date.now() - t0} ms)`);
}
fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
fs.rmSync(tmp, { recursive: true, force: true });
