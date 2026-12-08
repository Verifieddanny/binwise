// Main-thread side of the model: a tiny promise API over the worker.
import Worker from './worker?worker';

export type Progress = { loaded: number; total: number };
let worker: Worker | null = null;
let ready: Promise<string> | null = null;
let seq = 0;
const pending = new Map<number, { res: (e: Float32Array) => void; rej: (e: Error) => void }>();

export function loadModel(onProgress: (p: Progress) => void): Promise<string> {
  if (ready) return ready;
  worker = new Worker();
  ready = new Promise((res, rej) => {
    worker!.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === 'progress') onProgress(m);
      else if (m.type === 'ready') res(m.device);
      else if (m.type === 'embedding') { pending.get(m.id)?.res(m.e); pending.delete(m.id); }
      else if (m.type === 'error') {
        if (m.id != null && pending.has(m.id)) { pending.get(m.id)!.rej(new Error(m.message)); pending.delete(m.id); }
        else rej(new Error(m.message));
      }
    };
    worker!.postMessage({ type: 'load' });
  });
  return ready;
}

/** embed a square crop of a video frame, image or canvas */
export async function embed(source: CanvasImageSource, size = 288): Promise<Float32Array> {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext('2d')!;
  const w = (source as HTMLVideoElement).videoWidth || (source as HTMLImageElement).naturalWidth || (source as HTMLCanvasElement).width;
  const h = (source as HTMLVideoElement).videoHeight || (source as HTMLImageElement).naturalHeight || (source as HTMLCanvasElement).height;
  const s = Math.min(w, h) * 0.82; // what's inside the reticle
  g.drawImage(source, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  const bmp = c.transferToImageBitmap();
  const id = ++seq;
  return new Promise((res, rej) => { pending.set(id, { res, rej }); worker!.postMessage({ type: 'embed', id, image: bmp }, [bmp]); });
}
