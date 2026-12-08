// Compare vision encoders on TrashNet: zero-shot (6 materials) and embeddings for a linear head.
//   node scripts/eval-model.mjs <localModelDir|hubId> <dtype> <trashnetRoot> <perClass> <out.json>
import { env, AutoTokenizer, CLIPTextModelWithProjection, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import fs from 'fs'; import path from 'path';
const [mid, dtype, root, per, out] = process.argv.slice(2);
let id = mid;
if (fs.existsSync(mid)) { env.localModelPath = path.dirname(path.resolve(mid)) + '/'; env.allowRemoteModels = false; id = path.basename(mid); }
const tok = await AutoTokenizer.from_pretrained(id);
const tm = await CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'fp32' });
const proc = await AutoProcessor.from_pretrained(id);
const vm = await CLIPVisionModelWithProjection.from_pretrained(id, { dtype });
const classes = { cardboard: 'a photo of a flattened cardboard box', glass: 'a photo of a glass bottle or jar', metal: 'a photo of a metal can or tin', paper: 'a photo of paper, newspaper or office paper', plastic: 'a photo of a plastic bottle or plastic container', trash: 'a photo of mixed non-recyclable trash, wrappers and food waste' };
const names = Object.keys(classes);
const T = (await tm(tok(Object.values(classes), { padding: true, truncation: true, max_length: 77 }))).text_embeds.normalize().tolist();
let ok = 0, n = 0; const rows = []; const t0 = Date.now();
for (const c of names) for (const f of fs.readdirSync(path.join(root, c)).filter((f) => f.endsWith('.jpg')).slice(0, Number(per))) {
  const E = (await vm(await proc(await RawImage.read(path.join(root, c, f))))).image_embeds.normalize().tolist()[0];
  const s = T.map((t) => t.reduce((a, v, i) => a + v * E[i], 0));
  n++; if (names[s.indexOf(Math.max(...s))] === c) ok++;
  rows.push({ c, f, e: E.map((v) => +v.toFixed(5)) });
}
console.log(`${mid} ${dtype}: zero-shot ${(100 * ok / n).toFixed(1)}% on ${n}, ${((Date.now() - t0) / n).toFixed(0)} ms/img, dim ${rows[0].e.length}`);
if (out) fs.writeFileSync(out, JSON.stringify(rows));
