/* チケット・トゥ・ライド — the CPU thinks here so the table never stutters. */
var V = '?v=20270101';
importScripts('map.js' + V, 'engine.js' + V, 'ai.js' + V);
self.onmessage = function (e) {
  var d = e.data || {};
  var a = null;
  try { a = self.TTR_AI.choose(d.view, d.level, self.TTR_ENG.mulberry32(d.seed >>> 0), d.style); } catch (err) { a = null; }
  self.postMessage({ id: d.id, a: a });
};
