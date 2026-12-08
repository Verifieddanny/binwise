// Runs the image encoder off the main thread. Messages:
//   in : {type:'load'} | {type:'embed', id, image: ImageBitmap}
//   out: {type:'progress', loaded, total, file} | {type:'ready', device} | {type:'embedding', id, e: Float32Array, ms} | {type:'error', message}
import { env, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import MODEL from '../../data/model.json';

env.allowLocalModels = false;
env.useBrowserCache = true;
// transformers.js points ONNX Runtime at the jsDelivr CDN and, on non-Chrome browsers, re-imports that
// script from a blob: URL, which Safari/iOS refuses inside a worker ("Importing a module script failed").
// Clearing it makes ORT use the copy Vite already bundled: same origin, precached, works offline.
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = undefined as never;

let processor: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>> | null = null;
let model: Awaited<ReturnType<typeof CLIPVisionModelWithProjection.from_pretrained>> | null = null;
const canvas = new OffscreenCanvas(256, 256);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);

async function load() {
  const files: Record<string, { loaded: number; total: number }> = {};
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status === 'progress' && p.file) {
      files[p.file] = { loaded: p.loaded ?? 0, total: p.total ?? 0 };
      const loaded = Object.values(files).reduce((a, f) => a + f.loaded, 0);
      const total = Object.values(files).reduce((a, f) => a + f.total, 0);
      post({ type: 'progress', loaded, total, file: p.file });
    }
  };
  processor = await AutoProcessor.from_pretrained(MODEL.id, { progress_callback });
  let device: 'webgpu' | 'wasm' = 'wasm';
  if ('gpu' in navigator) {
    try {
      model = await CLIPVisionModelWithProjection.from_pretrained(MODEL.id, { dtype: MODEL.dtype as 'q8', device: 'webgpu', progress_callback });
      device = 'webgpu';
    } catch { model = null; }
  }
  if (!model) model = await CLIPVisionModelWithProjection.from_pretrained(MODEL.id, { dtype: MODEL.dtype as 'q8', device: 'wasm', progress_callback });
  // warm-up so the first real scan is fast
  ctx.fillStyle = '#888'; ctx.fillRect(0, 0, 256, 256);
  await embedCanvas();
  post({ type: 'ready', device });
}

async function embedCanvas() {
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const img = new RawImage(d.data, d.width, d.height, 4).rgb();
  const inputs = await processor!(img);
  const { image_embeds } = await model!(inputs);
  const e = image_embeds.normalize().data as Float32Array;
  return new Float32Array(e);
}

self.onmessage = async (ev: MessageEvent) => {
  const m = ev.data;
  try {
    if (m.type === 'load') await load();
    else if (m.type === 'embed') {
      const t0 = performance.now();
      const bmp: ImageBitmap = m.image;
      canvas.width = bmp.width; canvas.height = bmp.height;
      ctx.drawImage(bmp, 0, 0); bmp.close();
      const e = await embedCanvas();
      post({ type: 'embedding', id: m.id, e, ms: performance.now() - t0 }, [e.buffer]);
    }
  } catch (err) {
    post({ type: 'error', id: m.id, message: (err as Error).message });
  }
};
