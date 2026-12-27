// ZETA 3D LAB, the numbers. zeta_lab.wasm (src/zeta_lab.cpp) runs here, in a Worker, so that sampling the function at the Padua points
// (up to a second for the Lerch transcendent at degree 160) never stops the page: the sequencer, the sliders and the drawing stay free.
// Messages: { cmd: 'build', rid, kind, r, ar, ai, win, deg, G, step } -> { rid, n, count, err, gridErr, nodes, g, ms }
//           { cmd: 'exact', rid, kind, r, ar, ai, s, t } -> { rid, re, im }
importScripts('zeta_lab.js?v=4');

const LADDER = [32, 64, 96, 128, 160];
let M = null;
ZetaLab().then(m => { M = m; postMessage({ ready: true }); }, e => postMessage({ fatal: String(e && e.message || e) }));

function build(q) {
  const t0 = performance.now();
  M._lab_config(q.kind, q.r, q.ar, q.ai);
  // AUTO: the first degree whose error against the direct evaluation is below 1e-8, or the largest one
  let n = 0, count = 0, err = Infinity;
  for (const d of q.deg ? [q.deg] : LADDER) {
    n = d; count = M._lab_build(d, q.win[0], q.win[1], q.win[2], q.win[3]); err = M._lab_check();
    if (err < 1e-8) break;
  }
  const pn = M._lab_nodes() >> 2, nodes = M.HEAPF32.slice(pn, pn + 3 * count);
  const pg = M._lab_grid(q.G, q.G, q.step) >> 2, g = M.HEAPF32.slice(pg, pg + 3 * q.G * q.G);
  return { n, count, err, gridErr: M._lab_grid_error(), nodes, g, ms: performance.now() - t0 };
}

onmessage = e => {
  const q = e.data;
  if (!M) { postMessage({ rid: q.rid, error: 'the module is not loaded yet' }); return; }
  try {
    if (q.cmd === 'build') {
      const res = build(q);
      res.rid = q.rid;
      postMessage(res, [res.g.buffer, res.nodes.buffer]);
    } else if (q.cmd === 'exact') {
      M._lab_config(q.kind, q.r, q.ar, q.ai);
      const p = M._lab_exact(q.s, q.t) >> 3;
      postMessage({ rid: q.rid, re: M.HEAPF64[p], im: M.HEAPF64[p + 1] });
    }
  } catch (err) {
    postMessage({ rid: q.rid, error: String(err && err.message || err) });
  }
};
