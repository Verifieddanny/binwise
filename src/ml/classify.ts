// Turns an image embedding into a ranked list of items, fusing three signals:
//   1. zero-shot: cosine similarity to text prototypes of ~40 everyday items (precomputed, src/generated/items.json)
//   2. a material head: logistic regression on image embeddings, trained on 2,527 TrashNet photos (src/generated/head.json)
//   3. what you taught it: your own photos of an item on this phone (nearest neighbours)
import ITEMS_EMB from '../generated/items.json';
import HEAD from '../generated/head.json';
import ITEMS from '../../data/items.json';
import MODEL from '../../data/model.json';

export type Item = (typeof ITEMS)[number] & { custom?: boolean; bin?: string };
export type Taught = { itemId: string; e: number[] };
export type Ranked = { id: string; p: number; taught?: boolean }[];

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const softmax = (x: number[], t = 1) => { const m = Math.max(...x); const e = x.map((v) => Math.exp((v - m) / t)); const s = e.reduce((a, b) => a + b, 0); return e.map((v) => v / s); };

export function materialProbs(e: ArrayLike<number>) {
  const logits = HEAD.W.map((w: number[], k: number) => dot(w, e) + HEAD.b[k]);
  const p = softmax(logits);
  return Object.fromEntries(HEAD.classes.map((c: string, k: number) => [c, p[k]])) as Record<string, number>;
}

export function rank(e: ArrayLike<number>, taught: Taught[] = [], items: Item[] = ITEMS as Item[]): Ranked {
  const pm = materialProbs(e);
  const zs = ITEMS_EMB.map((it) => 100 * dot(it.e, e));
  const pz = softmax(zs);
  const byId = new Map(ITEMS_EMB.map((it, i) => [it.id, i]));
  const scores = items.filter((it) => byId.has(it.id)).map((it) => {
    const i = byId.get(it.id)!;
    return { id: it.id, s: Math.log(pz[i] + 1e-9) + MODEL.alpha * Math.log(pm[it.material] + 1e-9) };
  });
  const p = softmax(scores.map((x) => x.s));
  let out: Ranked = scores.map((x, i) => ({ id: x.id, p: p[i] })).sort((a, b) => b.p - a.p);

  // what you taught it wins when a photo of yours is clearly the closest match
  if (taught.length) {
    const best = new Map<string, number[]>();
    for (const t of taught) { const s = dot(t.e, e); best.set(t.itemId, [...(best.get(t.itemId) || []), s]); }
    const kn = [...best].map(([id, ss]) => ({ id, s: ss.sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, ss.length) })).sort((a, b) => b.s - a.s);
    const top = kn[0], second = kn[1]?.s ?? 0;
    if (top && top.s > TAUGHT_MIN && top.s - second > 0.02) {
      const conf = Math.min(0.99, 0.6 + (top.s - TAUGHT_MIN) * 4);
      out = [{ id: top.id, p: conf, taught: true }, ...out.filter((x) => x.id !== top.id).map((x) => ({ ...x, p: x.p * (1 - conf) }))];
    }
  }
  return out;
}

export const TAUGHT_MIN = 0.86;

/** average a few frames' embeddings: steadier than any single frame */
export function meanEmbedding(es: ArrayLike<number>[]) {
  const m = new Float32Array(es[0].length);
  for (const e of es) for (let i = 0; i < m.length; i++) m[i] += e[i] / es.length;
  const n = Math.hypot(...m); for (let i = 0; i < m.length; i++) m[i] /= n;
  return m;
}

export const confidenceLabel = (p: number) => (p >= 0.6 ? 'Sure' : p >= 0.35 ? 'Fairly sure' : 'Not sure');
