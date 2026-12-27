// On-device card detection. Photos never leave the phone.
const ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const MODEL_URL = "https://huggingface.co/sroot/lgd-cards-gen3/resolve/main/";
const SIZE = 640;
let loading;

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = ok;
    s.onerror = () => { s.remove(); fail(new Error("Could not load " + src)); };
    document.head.append(s);
  });
}

// Download once, then reuse the saved copy.
async function cachedFetch(url) {
  const cache = await caches.open("cards-model-v1").catch(() => null);
  const hit = cache && await cache.match(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Download failed: " + res.status);
  if (cache) await cache.put(url, res.clone()).catch(() => {});
  return res;
}

function loadModel() {
  loading ??= (async () => {
    await loadScript(ORT_URL + "ort.min.js");
    ort.env.wasm.wasmPaths = ORT_URL;
    const [model, names] = await Promise.all([
      cachedFetch(MODEL_URL + "model.onnx").then(r => r.arrayBuffer()),
      cachedFetch(MODEL_URL + "model.classes.json").then(r => r.json()),
    ]);
    const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
    return { session, names };
  })().catch(e => { loading = undefined; throw e; });
  return loading;
}

// Shrink the photo into a 640x640 square with gray padding.
async function toTensor(file) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "rgb(114,114,114)";
  g.fillRect(0, 0, SIZE, SIZE);
  const k = SIZE / Math.max(img.width, img.height);
  const w = img.width * k, h = img.height * k;
  g.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  const rgba = g.getImageData(0, 0, SIZE, SIZE).data;
  const data = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++)
    for (let c = 0; c < 3; c++) data[c * SIZE * SIZE + i] = rgba[i * 4 + c] / 255;
  return new ort.Tensor("float32", data, [1, 3, SIZE, SIZE]);
}

// Handles both YOLO export styles: [1,N,6] and [1,4+classes,N].
function decode(out, minScore = 0.4) {
  const d = out.data, boxes = [];
  if (out.dims[2] === 6) {
    for (let i = 0; i < out.dims[1]; i++) {
      const [x1, y1, x2, y2, score, cls] = d.slice(i * 6, i * 6 + 6);
      if (score >= minScore) boxes.push({ x1, y1, x2, y2, score, cls });
    }
  } else {
    const [, rows, n] = out.dims;
    for (let i = 0; i < n; i++) {
      let score = 0, cls = 0;
      for (let c = 4; c < rows; c++)
        if (d[c * n + i] > score) { score = d[c * n + i]; cls = c - 4; }
      if (score < minScore) continue;
      const x = d[i], y = d[n + i], w = d[2 * n + i], h = d[3 * n + i];
      boxes.push({ x1: x - w / 2, y1: y - h / 2, x2: x + w / 2, y2: y + h / 2, score, cls });
    }
  }
  return boxes;
}

function overlap(a, b) {
  const w = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
  const h = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
  const area = r => (r.x2 - r.x1) * (r.y2 - r.y1);
  return w * h / (area(a) + area(b) - w * h);
}

// One entry per card (a card can show two corners), best score first.
function toCards(boxes, names) {
  const kept = [];
  for (const b of [...boxes].sort((a, b) => b.score - a.score))
    if (!kept.some(k => overlap(k, b) > 0.5)) kept.push(b);
  const cards = new Map();
  for (const b of kept) {
    const name = names[b.cls];
    const card = cards.get(name) ?? { name, score: b.score, x: 0, y: 0, n: 0 };
    card.x += (b.x1 + b.x2) / 2;
    card.y += (b.y1 + b.y2) / 2;
    card.n++;
    cards.set(name, card);
  }
  return [...cards.values()].map(c => ({ name: c.name, score: c.score, x: c.x / c.n, y: c.y / c.n }));
}

// The cut card is the one sitting farthest from any other card.
function guessCut(cards) {
  const gap = c => Math.min(...cards.filter(o => o !== c).map(o => Math.hypot(o.x - c.x, o.y - c.y)));
  return cards.reduce((a, b) => gap(b) > gap(a) ? b : a).name;
}

async function detectCards(file) {
  const { session, names } = await loadModel();
  const result = await session.run({ [session.inputNames[0]]: await toTensor(file) });
  return toCards(decode(result[session.outputNames[0]]), names);
}
