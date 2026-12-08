/*
 * Builds puzzles off the main thread (the browser's Dispatchers.Default): a 12×12 board can take ~200 ms.
 * Message in: {id, n, opts} (opts as in HideSeek.generate). Message out: {id, g}.
 */
importScripts("engine.js");
self.onmessage = (e) => {
  const { id, n, opts } = e.data;
  self.postMessage({ id, g: self.HideSeek.generate(n, opts) });
};
