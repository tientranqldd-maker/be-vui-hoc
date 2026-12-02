// Adapted from datmt/tiny-voca-vi v0.2.2 (Apache-2.0). See LICENSE.
// TinyVoca-Vi Web Worker: single-thread ORT-web WASM inference + Cache Storage + chunking.
const ORT_CDN = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
importScripts(ORT_CDN + "ort.wasm.min.js", "./g2p.js?v=0.2.2");

// The model is served by the app's Cloudflare Worker, not fetched by Chrome
// directly from Hugging Face. Version-specific cache avoids stale CORS failures.
const MODEL_URL = "./assets/tiny-voca-vi-v0.2.2.onnx";
const CACHE_NAME = "tiny-voca-vi-v0.2.2-bvh-same-origin";
const SAMPLE_RATE = 24000;
const MIN_MODEL_BYTES = 10 * 1024 * 1024;
const MAX_MODEL_BYTES = 25 * 1024 * 1024;

let session = null;
let hasVoiceId = false;
let currentRunId = 0;

function postStatus(text, progress = null) {
  postMessage({ type: "status", text, progress });
}

async function fetchModelWithCache(url) {
  // Absolute URL relative to the Worker script, on the *same origin* as app.
  // Never redirect the user's browser to the external model storage/CDN.
  const targetUrl = new URL(url, self.location.href).href;
  if (new URL(targetUrl).origin !== self.location.origin) throw new Error("Nguồn model không cùng tên miền app.");
  let cache = null;
  try {
    if (typeof caches !== "undefined") {
      cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(targetUrl);
      if (hit) {
        const data = new Uint8Array(await hit.arrayBuffer());
        if (data.byteLength >= MIN_MODEL_BYTES && data.byteLength <= MAX_MODEL_BYTES) {
          postStatus("Đã tìm thấy model trong bộ nhớ thiết bị.", 1);
          return { bytes: data, fromCache: true };
        }
        await cache.delete(targetUrl);
      }
    }
  } catch (_) { cache = null; }

  postStatus("Đang tải model từ Cloudflare Bé Vui Học…", 0);
  let resp;
  try { resp = await fetch(targetUrl, { credentials: "same-origin", redirect: "error" }); }
  catch (err) { throw new Error("Không kết nối được Cloudflare để tải model: " + (err?.message || err)); }
  if (!resp.ok) throw new Error("Cloudflare trả HTTP " + resp.status + " khi tải model.");
  const contentType = resp.headers.get("content-type") || "";
  if (/text\/html|application\/json|text\/plain/i.test(contentType)) {
    throw new Error("Model trên Cloudflare không phải ONNX (" + contentType + ").");
  }
  const expected = Number(resp.headers.get("content-length")) || 0;
  if (expected && (expected < MIN_MODEL_BYTES || expected > MAX_MODEL_BYTES)) {
    throw new Error("Dung lượng model Cloudflare không hợp lệ: " + expected);
  }
  let bytes;
  if (!resp.body || !expected) {
    bytes = new Uint8Array(await resp.arrayBuffer());
  } else {
    const reader = resp.body.getReader(), chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.byteLength;
      if (got > MAX_MODEL_BYTES) throw new Error("Model vượt giới hạn kích thước.");
      chunks.push(value);
      postStatus("Tải model từ Cloudflare (" + (got / 1e6).toFixed(1) + " MB)…", Math.min(got / expected, 1));
    }
    bytes = new Uint8Array(got);
    let pos = 0;
    for (const part of chunks) { bytes.set(part, pos); pos += part.byteLength; }
  }
  if (bytes.byteLength < MIN_MODEL_BYTES || bytes.byteLength > MAX_MODEL_BYTES) {
    throw new Error("Nội dung model ONNX không hợp lệ: " + bytes.byteLength + " bytes.");
  }
  if (cache) {
    try { await cache.put(targetUrl, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })); }
    catch (_) { /* No storage quota is fine; still use the model in memory. */ }
  }
  return { bytes, fromCache: false };
}

function makeInt64(arr) {
  return new ort.Tensor("int64", BigInt64Array.from(arr, (v) => BigInt(v)), [1, arr.length]);
}
function makeInt64Scalar1(v) {
  return new ort.Tensor("int64", BigInt64Array.from([BigInt(v)]), [1]);
}
function makeFloat1(v) {
  return new ort.Tensor("float32", Float32Array.from([v]), [1]);
}

async function runChunk(utt, { voiceId = 1, speed, pitchShift, pause, stress = 1 }) {
  const t0 = performance.now();
  const feeds = {
    phoneme_ids: makeInt64(utt.phonemeIds),
    tone_ids: makeInt64(utt.toneIds),
    syl_pos: makeInt64(utt.sylPos),
    speed: makeFloat1(speed),
    pitch_shift: makeFloat1(pitchShift),
    pause: makeFloat1(pause),
  };
  if (hasVoiceId) {
    feeds.voice_id = makeInt64Scalar1(voiceId);
  }
  if (session.inputNames.includes("stress")) {
    feeds.stress = new ort.Tensor("float32", Float32Array.from(TinyVocaG2P.stressFeatures(utt, stress)), [1, utt.phonemeIds.length, 3]);
  }
  const out = await session.run(feeds);
  const inferMs = performance.now() - t0;
  const audio = new Float32Array(out.audio.data);
  // Soft peak limiter to prevent 16-bit/DAC clipping
  let peak = 0;
  for (let i = 0; i < audio.length; i++) {
    const a = Math.abs(audio[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.98) {
    const g = 0.98 / peak;
    for (let i = 0; i < audio.length; i++) audio[i] *= g;
  }
  return { audio, inferMs, durations: Array.from(out.durations.data, Number) };
}

async function initModel(modelUrl = MODEL_URL) {
  const tStart = performance.now();
  if (session) {
    try { await session.release(); } catch (_) {}
    session = null;
  }
  const tFetch0 = performance.now();
  const { bytes, fromCache } = await fetchModelWithCache(modelUrl);
  const fetchMs = performance.now() - tFetch0;

  postStatus("Initializing WASM session (1 thread)...", 1.0);
  ort.env.wasm.wasmPaths = ORT_CDN;
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.simd = true;

  const tSess = performance.now();
  session = await ort.InferenceSession.create(bytes, {
    executionProviders: ["wasm"],
    graphOptimizationLevel: "basic",
  });
  hasVoiceId = Array.isArray(session.inputNames) && session.inputNames.includes("voice_id");
  const sessMs = performance.now() - tSess;

  postStatus("Warming up WASM JIT...", 1.0);
  const tWarm = performance.now();
  const warmUtt = TinyVocaG2P.phonemize("Xin chào.");
  await runChunk(warmUtt, { voiceId: 1, speed: 1.0, pitchShift: 0.0, pause: 1.0 });
  const warmMs = performance.now() - tWarm;

  postMessage({
    type: "ready",
    modelUrl,
    hasVoiceId,
    sampleRate: SAMPLE_RATE,
    modelBytes: bytes.byteLength,
    fromCache,
    loadMs: performance.now() - tStart,
    fetchMs,
    sessionMs: sessMs,
    warmupMs: warmMs,
  });
}

async function speak({ id, text, voiceId = 1, speed = 1.0, pitchShift = 0.0, pause = 1.0, stress = 1.0, shortFirst = true }) {
  if (!session) throw new Error("Model not loaded yet");
  currentRunId = id;
  const tReq = performance.now();

  const tG2p0 = performance.now();
  const chunks = shortFirst
    ? TinyVocaG2P.chunkText(text)
    : [TinyVocaG2P.normalizeText(text)];
  const utts = chunks.map((c) => TinyVocaG2P.phonemize(c));
  const g2pMs = performance.now() - tG2p0;

  if (!utts.length) {
    postMessage({ type: "done", id, totalMs: 0, g2pMs, totalInferMs: 0, totalAudioSec: 0 });
    return;
  }

  let totalInferMs = 0;
  let totalAudioSec = 0;
  let ttfaMs = null;

  for (let i = 0; i < utts.length; i++) {
    if (currentRunId !== id) return; // cancelled
    const utt = utts[i];
    const { audio: speech, inferMs } = await runChunk(utt, { voiceId, speed, pitchShift, pause, stress });
    if (currentRunId !== id) return;
    // Gap after a sentence (chunks already end with ~100 ms of silence)
    const gapSec = i + 1 < utts.length && /[.!?]$/.test(chunks[i]) ? 0.25 * pause / speed : 0;
    const audio = new Float32Array(speech.length + Math.round(gapSec * SAMPLE_RATE));
    audio.set(speech);

    const audioSec = audio.length / SAMPLE_RATE;
    totalInferMs += inferMs;
    totalAudioSec += audioSec;
    if (ttfaMs === null) ttfaMs = performance.now() - tReq;

    postMessage(
      {
        type: "chunk",
        id,
        index: i,
        total: utts.length,
        chunkText: chunks[i],
        normalizedText: utt.normalizedText,
        symbols: utt.symbols,
        toneIds: utt.toneIds,
        audio,
        sampleRate: SAMPLE_RATE,
        inferMs,
        audioSec,
        rtf: (inferMs / 1000) / Math.max(audioSec, 1e-6),
        ttfaMs,
        g2pMs,
      },
      [audio.buffer]
    );
  }

  postMessage({
    type: "done",
    id,
    totalMs: performance.now() - tReq,
    ttfaMs,
    g2pMs,
    totalInferMs,
    totalAudioSec,
    overallRtf: (totalInferMs / 1000) / Math.max(totalAudioSec, 1e-6),
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      await initModel(data.modelUrl || MODEL_URL);
    } else if (data.type === "speak") {
      await speak(data);
    } else if (data.type === "stop") {
      currentRunId = -1;
    } else if (data.type === "clearCache") {
      if (typeof caches !== "undefined") await caches.delete(CACHE_NAME);
      postMessage({ type: "cacheCleared" });
    }
  } catch (err) {
    postMessage({ type: "error", id: data.id, message: String(err?.message || err) });
  }
};
