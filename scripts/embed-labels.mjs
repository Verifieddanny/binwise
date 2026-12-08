// Precompute the text side of the zero-shot classifier, so phones only download the vision encoder.
//   node scripts/embed-labels.mjs   -> src/generated/items.json
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers';
import fs from 'fs';
const MODEL = JSON.parse(fs.readFileSync('data/model.json', 'utf8'));
const items = JSON.parse(fs.readFileSync('data/items.json', 'utf8'));
const tok = await AutoTokenizer.from_pretrained(MODEL.id);
const tm = await CLIPTextModelWithProjection.from_pretrained(MODEL.id, { dtype: 'fp32' });
const T = ['a photo of {}.', 'a close-up photo of {}.', 'a photo of {} on a table.', 'a phone photo of {} held in a hand.'];
const out = [];
for (const it of items) {
  const texts = it.prompts.flatMap((p) => T.map((t) => t.replace('{}', p)));
  const E = (await tm(tok(texts, { padding: true, truncation: true, max_length: 77 }))).text_embeds.normalize().tolist();
  const m = E[0].map((_, i) => E.reduce((a, e) => a + e[i], 0) / E.length);
  const n = Math.hypot(...m);
  out.push({ id: it.id, e: m.map((v) => +(v / n).toFixed(5)) });
}
fs.writeFileSync('src/generated/items.json', JSON.stringify(out));
console.log('embedded', out.length, 'items');
