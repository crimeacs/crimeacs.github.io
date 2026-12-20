// Runs the network off the main thread, one 30 s window at a time, the most urgent first.
importScripts("../sedenoss/ort/ort.wasm.min.js", "seismic.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("../sedenoss/ort/", self.location.href).href;
let session; const queue = []; let busy = false;

async function work() {
  if (busy || !session) return;
  busy = true;
  while (queue.length) {
    const job = queue.shift(), n = job.x.length / 3, began = performance.now();
    try {
      const { logp } = await session.run({ x: new ort.Tensor("float32", job.x, [1, 3, n]) });
      const took = performance.now() - began, at = job.from / Seismic.RATE, found = [], curves = [];
      for (let k = 0; k < 2; k++) {
        const one = logp.data.slice(k * (n + 1), (k + 1) * (n + 1));
        found.push(...Seismic.picks(one, k).map((q) => ({ ...q, time: at + q.time, low: at + q.low, high: at + q.high })));
        curves.push(Float32Array.from(one.subarray(0, n), Math.exp));
      }
      postMessage({ type: "done", id: job.id, from: job.from, found, curves, took }, curves.map((c) => c.buffer));
    } catch (error) { postMessage({ type: "failed", id: job.id, message: String(error) }); }
    await new Promise((r) => setTimeout(r));                     // let newer, more urgent jobs in
  }
  busy = false;
}
onmessage = ({ data }) => { if (data.urgent) queue.unshift(data); else queue.push(data); work(); };
ort.InferenceSession.create("phasehunter-v1.onnx", { executionProviders: ["wasm"], graphOptimizationLevel: "all" })
  .then((s) => { session = s; postMessage({ type: "ready" }); work(); })
  .catch((error) => postMessage({ type: "broken", message: String(error) }));
