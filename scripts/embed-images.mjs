// Embed every image under <root>/<class>/*.jpg with the vision encoder in data/model.json (same weights as the phone).
//   node scripts/embed-images.mjs <root> out.json
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';
import fs from 'fs'; import path from 'path';
const MODEL = JSON.parse(fs.readFileSync('data/model.json', 'utf8'));
const [root, out] = process.argv.slice(2);
const id = MODEL.id;
const proc = await AutoProcessor.from_pretrained(id);
const vm = await CLIPVisionModelWithProjection.from_pretrained(id, { dtype: MODEL.dtype });
const rows = [];
for (const c of fs.readdirSync(root).filter((d) => fs.statSync(path.join(root, d)).isDirectory())) {
  for (const f of fs.readdirSync(path.join(root, c)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
    const E = (await vm(await proc(await RawImage.read(path.join(root, c, f))))).image_embeds.normalize().tolist()[0];
    rows.push({ c, f, e: E.map((v) => +v.toFixed(5)) });
  }
  console.log(c, rows.length);
}
fs.writeFileSync(out, JSON.stringify(rows));
