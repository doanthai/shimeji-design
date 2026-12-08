/*
 * Hide & Seek sound: SFX + two music loops from audio/ (all synthesized by tools/make-audio.js, owned outright).
 * Web Audio, so effects overlap with no latency and the loops repeat with no gap (loopStart/loopEnd from
 * audio/manifest.json). Nothing plays until the first tap (browser autoplay rules); music pauses while the tab
 * is hidden. Settings live in localStorage "hideseek.sound.v1". Spec: docs/HIDE_AND_SEEK_GDD.md §7.5.
 */
(function () {
  "use strict";
  const KEY = "hideseek.sound.v1";
  const DEF = { sfx: true, music: true, sfxVol: 0.8, musicVol: 0.45 };
  let S = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } })());
  const save = () => localStorage.setItem(KEY, JSON.stringify(S));

  let ctx = null, sfxBus = null, musicBus = null, duckGain = null, manifest = null;
  const buffers = {}, pending = {};
  let want = null, cur = null; // music track asked for / playing: { name, src, gain }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    sfxBus = ctx.createGain(); musicBus = ctx.createGain(); duckGain = ctx.createGain();
    sfxBus.connect(ctx.destination); musicBus.connect(duckGain).connect(ctx.destination);
    applyVolumes();
    fetch("audio/manifest.json").then((r) => r.json()).then((m) => { manifest = m; m.sfx.forEach((n) => load(n)); if (want) startMusic(want); });
    return ctx;
  }
  function applyVolumes() {
    if (!ctx) return;
    sfxBus.gain.value = S.sfx ? S.sfxVol : 0;
    musicBus.gain.setTargetAtTime(S.music ? S.musicVol : 0, ctx.currentTime, 0.15);
  }
  function load(name, file) {
    return pending[name] || (pending[name] = fetch("audio/" + (file || name + ".mp3")).then((r) => r.arrayBuffer())
      .then((b) => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no))).then((buf) => (buffers[name] = buf))
      .catch(() => { delete pending[name]; return null; })); // retry on the next play()
  }
  // First gesture unlocks audio (autoplay policy).
  const unlock = () => { if (!ensure()) return; if (ctx.state === "suspended") ctx.resume(); };
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (!ctx) return; document.hidden ? ctx.suspend() : ctx.resume(); });

  /** Play an effect. rate: pitch/speed (1 = as recorded). delay: seconds from now. */
  function play(name, o) {
    if (!S.sfx || !ctx || ctx.state !== "running") return;
    const b = buffers[name]; if (!b) { if (manifest) load(name); return; }
    o = o || {};
    const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = o.rate || 1;
    const g = ctx.createGain(); g.gain.value = o.gain == null ? 1 : o.gain;
    src.connect(g).connect(sfxBus); src.start(ctx.currentTime + (o.delay || 0));
  }

  /** Switch the music loop ("hub" | "game" | null) with a crossfade. Same track = keep playing. */
  function music(name) {
    want = name;
    if (cur && cur.name === name) return;
    if (cur) { const c = cur; cur = null; c.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.35); c.src.stop(ctx.currentTime + 2); }
    if (name && ctx && manifest) startMusic(name);
  }
  function startMusic(name) {
    if (cur && cur.name === name) return;
    const m = manifest.music[name]; if (!m) return;
    load("music_" + name, m.file).then((buf) => {
      if (!buf || want !== name || (cur && cur.name === name)) return;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = m.loopStart; src.loopEnd = m.loopEnd;
      const gain = ctx.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
      src.connect(gain).connect(musicBus); src.start(0, m.loopStart);
      cur = { name, src, gain };
    });
  }
  /** Dip the music under a jingle (win / lose), then bring it back. */
  function duck(depth, sec) {
    if (!ctx) return;
    const g = duckGain.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(depth == null ? 0.2 : depth, t + 0.15);
    g.setValueAtTime(depth == null ? 0.2 : depth, t + (sec || 3)); g.linearRampToValueAtTime(1, t + (sec || 3) + 1.5);
  }

  function set(k, v) { S[k] = v; save(); applyVolumes(); }
  window.HideSeekSound = {
    play, music, duck,
    get settings() { return Object.assign({}, S); },
    setSfx(on) { set("sfx", !!on); },
    setMusic(on) { set("music", !!on); },
    setSfxVol(v) { set("sfxVol", +v); },
    setMusicVol(v) { set("musicVol", +v); },
    get names() { return manifest ? manifest.sfx.slice() : []; },
    /** For QA: audio state, music track playing, how many sounds are decoded. */
    get state() { return { audio: ctx ? ctx.state : "locked", music: cur ? cur.name : null, loaded: Object.keys(buffers).length }; },
  };
})();
