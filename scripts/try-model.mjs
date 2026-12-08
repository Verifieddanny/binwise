import { AutoTokenizer, CLIPTextModelWithProjection, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import fs from 'fs'; import path from 'path';
const id = 'Xenova/mobileclip_s0';
const tok = await AutoTokenizer.from_pretrained(id);
const tm = await CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'fp32' });
const proc = await AutoProcessor.from_pretrained(id);
const vm = await CLIPVisionModelWithProjection.from_pretrained(id, { dtype: process.env.VDT || 'q8' });
const classes = { cardboard: 'a photo of a flattened cardboard box', glass: 'a photo of a glass bottle or jar', metal: 'a photo of a metal can or tin', paper: 'a photo of paper, newspaper or office paper', plastic: 'a photo of a plastic bottle or plastic container', trash: 'a photo of mixed non-recyclable trash, wrappers and food waste' };
const names = Object.keys(classes);
const ti = tok(Object.values(classes), { padding: 'max_length', truncation: true });
const T = (await tm(ti)).text_embeds.normalize().tolist();
const root = process.argv[2]; const per = Number(process.argv[3] || 15);
let ok = 0, n = 0; const conf = {};
const t0 = Date.now();
for (const c of names) {
  const files = fs.readdirSync(path.join(root, c)).filter((f) => f.endsWith('.jpg')).slice(0, per);
  for (const f of files) {
    const img = await RawImage.read(path.join(root, c, f));
    const E = (await vm(await proc(img))).image_embeds.normalize().tolist()[0];
    const s = T.map((t) => t.reduce((a, v, i) => a + v * E[i], 0));
    const p = names[s.indexOf(Math.max(...s))];
    n++; if (p === c) ok++; conf[c + '>' + p] = (conf[c + '>' + p] || 0) + 1;
  }
}
console.log(`zero-shot accuracy ${ok}/${n} = ${(100 * ok / n).toFixed(1)}%  (${((Date.now() - t0) / n).toFixed(0)} ms/img)`);
console.log(Object.entries(conf).filter(([k]) => k.split('>')[0] !== k.split('>')[1]).sort((a, b) => b[1] - a[1]).slice(0, 8));
