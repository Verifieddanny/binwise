# Binwise

**Which bin? For your city.** Point your phone at anything you're about to throw away. Binwise tells you which bin it goes in under *your city's* rules, explains why, and in Lagos tells you whether someone will pay you for it.

It runs entirely on your phone. There's no server and no account, and nothing is uploaded. It keeps working offline after the first visit.

Built for **Arbiter Hacks V1, Theme Track: Rethinking Waste**.

---

## The waste problem we targeted

Recycling fails at the very first step: **people put things in the wrong bin.** One greasy box or foil wrapper in a bag of recyclables can send the whole bag to a dumpsite. When the bins are mixed, the recyclables that *are* sorted correctly lose their value too.

In Lagos this hurts in two ways:
- **Contamination.** LAWMA's Blue Box programme asks homes to keep a **blue** bag for recyclables (plastics, pure-water sachets, cans, paper) and a **black** bag for general waste. Most people have never been told which item goes where. A foil-lined noodle wrapper looks like plastic, but it isn't recyclable.
- **Money left in the bin.** PET bottles, pure-water sachets, cans, glass and paper all have buyers. Recyclers and buy-back schemes pay for them by the kilo. When these go in the black bag, that value is lost.

**How we measure whether it works:**
1. **Contamination rate:** the share of items people would have put in the wrong bin.
   - In *Guess first* mode you say where you'd put the item before Binwise answers, so the app records your guess next to the right answer.
   - The before figure is how often your guess was wrong.
   - The after figure is the share of items still in the wrong bin once people follow Binwise, measured with a household bin audit.
2. **Kilograms diverted** from the black bin, estimated from each item's typical weight.
3. **Kilograms worth selling** instead of binning (Lagos).
4. **Model accuracy in the field:** how often the first answer was right, from real scans and user corrections.

All four are counted live on the Impact screen. *Copy results* exports them as a table.

## What it does

| | |
|---|---|
| **Scan** | Live camera with a running guess. Tap to get the bin, the reason, prep steps ("rinse", "crush it flat") and close alternatives to pick from if it's wrong. |
| **Sell it** | In Lagos, items recyclers buy (PET, pure-water sachets, cans, glass, paper and cardboard) get a *Don't bin it, sell it* card. |
| **Teach** | Hold a button and turn an item slowly. Binwise learns it on the phone in seconds. Every correction you make is also a free example. |
| **Impact** | kg kept out of the black bin, % right first time, kg worth selling, and how often your own guesses were wrong. |
| **Cities** | Lagos (LAWMA Blue Box, buy-back) and San Francisco (Recology's three bins). Each city is one JSON file, so adding a city needs no code. |

## How it works

```mermaid
flowchart TD
    A[Camera frame] --> B["CLIP image encoder<br/>(on the phone, Web Worker)"]
    B --> C[512-d embedding]
    C --> D["Zero-shot over 42 items<br/>(precomputed text prototypes)"]
    C --> E["Material head<br/>(logistic regression, TrashNet)"]
    C --> F["Your taught photos<br/>(nearest neighbours)"]
    D --> G["Fused score<br/>log p(item) + 1.5 · log p(material)"]
    E --> G
    G --> H[Item]
    F -- "clear match overrides" --> H
    H --> I["City rules<br/>data/cities/*.json"]
    I --> J["Bin · why · prep · sell"]
```

- **Encoder:** OpenAI CLIP ViT-B/32 (MIT), 4-bit/fp16 ONNX, 53 MB. It runs in a Web Worker through [transformers.js](https://github.com/huggingface/transformers.js) on WebGPU, falling back to WASM. The model and the runtime are cached, so it works offline after the first visit.
- **Zero-shot items:** 42 everyday items, including Lagos ones such as pure-water sachets, noodle packets, malt cans, milk tins, egg trays and styrofoam packs. Each item has 2–3 descriptions × 4 photo templates. The text embeddings are computed once at build time (`scripts/embed-labels.mjs`), so the phone never downloads the text model.
- **Material head:** a logistic regression on image embeddings, trained on the 2,527 photos of TrashNet (MIT): cardboard, glass, metal, paper, plastic and trash. It is fused with the zero-shot item scores as `log p(item) + 1.5 · log p(material of item)`.
- **Teach mode:** stores your own embeddings on the device and uses k-NN with a margin test. A clear match overrides the rest.

### What we measured

On TrashNet, classifying the six materials:

| Encoder (on-device size, licence) | Zero-shot | + trained head (5-fold) |
|---|---|---|
| Apple MobileCLIP-S0 (23 MB, research-only licence) | 73.5% | 92.9% |
| **OpenAI CLIP B/32 q4f16 (53 MB, MIT): shipped** | **73.0%** | **91.0%** |
| OpenAI CLIP B/32 int8 (89 MB, MIT) | 72.7% | 89.6% |
| TinyCLIP-8M (33 MB, MIT) | 51.9% | 85.0% |

We picked CLIP q4f16. It is as accurate as the larger build, and its MIT licence means Binwise can actually be deployed. MobileCLIP's weights are licensed for research use only.

The trained head lifts accuracy from **73% to 91%** on photos it hasn't seen. Field results from scanning real household waste in Lagos: *coming soon.*

## Try it

Open the live link on your phone, then use **Add to Home screen**. The first visit downloads the model, about 80 MB including the runtime, once. After that it works offline.

On a laptop, use the webcam or the image button.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # static site in dist/
```

The camera on a phone needs HTTPS, so test on the deployed link or through an HTTPS tunnel.

### Rebuild the model data

```bash
node scripts/embed-labels.mjs                          # item text prototypes -> src/generated/items.json
node scripts/embed-images.mjs <dir-of-class-folders> emb.json
python3 scripts/train-head.py emb.json [more.json]     # material head -> src/generated/head.json
node scripts/eval-model.mjs <model> <dtype> <trashnet-dir> <per-class> [out.json]
```

The encoder is set in `data/model.json`. Change it there and rerun the two scripts above.

### Add a city
Copy `data/cities/lagos.json` and give it:
- the city's bins (`label`, `sub`, `color`);
- a rule for every item id in `data/items.json`: `bin`, `why`, `prep`, and optionally `sell`.

Then add the file to `CITIES` in `src/data.ts`.

## Project structure

```
data/items.json          42 items: names, prompts, material, typical weight
data/cities/*.json       per-city bins and rules
data/model.json          which encoder the app and the scripts use
src/ml/worker.ts         the encoder, in a Web Worker
src/ml/classify.ts       fusion of zero-shot, material head and taught examples
src/ui/*                 result sheet, teach, impact
scripts/*                embeddings, head training, evaluation
```

## Limits, and what's next

- The rules are simplified, and Lagos rules vary by area and by recycler. Each result names its source, and the city file is the place to correct them.
- The live camera works best with one item in the frame. Next is a **bin check** mode: photograph an open bin and flag the items that don't belong.
- Next steps:
  - Recycler and buy-back drop-off points on a map.
  - Live per-kilo prices from Lagos buyers.
  - Pidgin and Yoruba labels.
  - An optional, anonymous count of what a community throws away, to help recyclers plan pick-ups.

## Credits and licences

- Code: MIT (see `LICENSE`).
- Image encoder: [OpenAI CLIP ViT-B/32](https://github.com/openai/CLIP), MIT. ONNX export by [Xenova](https://huggingface.co/Xenova/clip-vit-base-patch32).
- Material photos: [TrashNet](https://github.com/garythung/trashnet) by Gary Thung and Mindy Yang, MIT.
- Runtime: [transformers.js](https://github.com/huggingface/transformers.js), Apache-2.0.
- Icons: [Hugeicons](https://hugeicons.com) free set. Fonts: Bricolage Grotesque and Inter (OFL).
- Lagos guidance: LAWMA's Blue Box programme. Lagos State's single-use plastics and styrofoam ban, announced in 2024 and enforced from July 2025.
