// Распаковка моделей (упаковка без потерь: pak3d.py). Старые браузеры без DecompressionStream берут полный файл.
export async function unpack(s, full) {
  if (!globalThis.DecompressionStream) return import(full);
  const z = Uint8Array.from(atob(s), c => c.charCodeAt(0)), d = new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = new DataView(d.buffer).getUint32(0, true), [M, H] = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + n))), P = {}; let at = 4 + n;
  for (const k in H) P[k] = H[k].map(([m, o, s, w, v, i]) => ({m, o, s, w, v, c: i}));
  const all = Object.values(P).flat();
  for (const q of all) { const a = new Uint16Array(q.v * 3), L = q.v * 3; for (let x = 0, j = 0; x < 3; x++) for (let i = 0, t = 0; i < q.v; i++, j++) { t = t + d[at + j] + d[at + L + j] * 256 & 65535; a[i * 3 + x] = t; } at += L * 2; q.p = a; }
  for (const q of all) { const a = new Int8Array(q.v * 3); for (let x = 0, j = 0; x < 3; x++) for (let i = 0, t = 0; i < q.v; i++, j++) { t += d[at + j]; a[i * 3 + x] = t; } at += q.v * 3; q.n = a; }
  for (const q of all) { const L = q.c, a = new (q.w ? Uint32Array : Uint16Array)(L); for (let i = 0, t = 0; i < L; i++) { const e = (d[at + i] | d[at + L + i] << 8 | d[at + L * 2 + i] << 16 | d[at + L * 3 + i] << 24) >>> 0; t += e & 1 ? -(e >>> 1) - 1 : e >>> 1; a[i] = t; } at += L * 4; q.i = a; }
  return {M, P};
}
