import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { Copy01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import type { City, CustomItem, ItemDef } from '../data';
import type { LogEntry } from '../store';
import { Counter, Icon, Switch } from './bits';

/** What your sorting has done, and the evidence for the "how would we measure it" question. */
export function ImpactView({ log, city, items, custom, guessFirst, setGuessFirst, testMode, setTestMode, onReset, toast }: {
  log: LogEntry[]; city: City; items: ItemDef[]; custom: CustomItem[];
  guessFirst: boolean; setGuessFirst: (v: boolean) => void; testMode: boolean; setTestMode: (v: boolean) => void;
  onReset: () => void; toast: (s: string) => void;
}) {
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const ctx = gsap.context(() => { gsap.from('h1,.lede,.stat,.toggle,.h3,.li,.btn', { y: 22, opacity: 0, stagger: 0.035, duration: 0.5, ease: 'power3.out' }); }, page); return () => ctx.revert(); }, []);

  const mine = log.filter((l) => l.city === city.id);
  const n = mine.length;
  const right = mine.filter((l) => !l.corrected).length;
  const diverted = mine.filter((l) => l.bin !== 'black').reduce((a, l) => a + l.kg, 0);
  const sellable = mine.filter((l) => l.sell).reduce((a, l) => a + l.kg, 0);
  const guessed = mine.filter((l) => l.guess);
  const wrongGuess = guessed.filter((l) => l.guess !== l.bin).length;
  const name = (id: string) => items.find((i) => i.id === id)?.name ?? custom.find((c) => c.id === id)?.name ?? id;

  const copy = async () => {
    const tests = mine.filter((l) => l.test);
    const rows = (tests.length ? tests : mine).map((l, i) => `| ${i + 1} | ${name(l.final)} | ${name(l.predicted)} | ${Math.round(l.p * 100)}% | ${l.corrected ? '✗' : '✓'} | ${city.bins[l.bin]?.label ?? l.bin} |${l.guess ? ` ${city.bins[l.guess]?.label} |` : ' |'}`);
    const acc = (tests.length ? tests : mine).filter((l) => !l.corrected).length;
    const md = `Binwise test, ${city.name}, ${new Date().toISOString().slice(0, 10)}: ${acc}/${rows.length} right first time\n\n| # | Item | Binwise said | Confidence | Right? | Bin | Your guess |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
    try { await navigator.clipboard.writeText(md); toast('Copied the results table'); } catch { toast('Copy failed'); }
  };

  return (
    <div className="page" ref={page}>
      <h1>Your impact</h1>
      <p className="lede">Everything you've scanned in {city.name}, counted on this phone.</p>
      <div className="stats">
        <div className="stat hero">
          <div className="k">Kept out of the black bin</div>
          <div className="n"><Counter value={diverted} decimals={2} /><small>kg</small></div>
        </div>
        <div className="stat"><div className="k">Items scanned</div><div className="n"><Counter value={n} /></div></div>
        <div className="stat"><div className="k">Right first time</div><div className="n"><Counter value={n ? (100 * right) / n : 0} /><small>%</small></div></div>
        {city.id === 'lagos' && <div className="stat"><div className="k">Worth selling, not binning</div><div className="n"><Counter value={sellable} decimals={2} /><small>kg</small></div></div>}
        <div className="stat"><div className="k">Your guesses that were wrong</div><div className="n">{guessed.length ? <><Counter value={(100 * wrongGuess) / guessed.length} /><small>%</small></> : <small style={{ fontSize: 15 }}>turn on Guess first</small>}</div></div>
      </div>

      <div className="toggle"><div>Guess first<small>Say where you'd bin it before Binwise answers. Measures how often people get it wrong.</small></div><Switch on={guessFirst} onChange={setGuessFirst} /></div>
      <div className="toggle"><div>Test mode<small>Tag scans as a test run, for an accuracy table you can copy.</small></div><Switch on={testMode} onChange={setTestMode} /></div>

      <div className="h3">Recent</div>
      {mine.length === 0 ? <div className="empty">No scans yet. Point the camera at something you're about to throw away.</div> : (
        <div className="list">
          {mine.slice().reverse().slice(0, 30).map((l) => (
            <div className="li" key={l.t}>
              {l.thumb ? <img src={l.thumb} alt="" /> : <div style={{ width: 46, height: 46 }} />}
              <div className="t"><b>{name(l.final)}{l.test ? ' · test' : ''}</b><span>{l.corrected ? `Corrected from ${name(l.predicted)}` : `${Math.round(l.p * 100)}% sure`}{l.guess ? ` · you guessed ${city.bins[l.guess]?.label}` : ''}</span></div>
              <span className="pill" style={{ background: city.bins[l.bin]?.color }}>{city.bins[l.bin]?.label}</span>
            </div>
          ))}
        </div>
      )}
      <div className="row">
        <button className="btn lime" onClick={copy}><Icon icon={Copy01Icon} /> Copy results</button>
        <button className="btn light" style={{ flex: 'none', width: 54 }} aria-label="Clear history" onClick={() => { if (confirm('Clear your scan history on this phone?')) onReset(); }}><Icon icon={Delete02Icon} /></button>
      </div>
    </div>
  );
}
