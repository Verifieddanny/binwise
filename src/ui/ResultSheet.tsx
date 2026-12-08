import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Tick02Icon, MoneyBag02Icon, Idea01Icon, AiBrain01Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import type { City, CustomItem, ItemDef } from '../data';
import { ruleFor } from '../data';
import type { Ranked } from '../ml/classify';
import { confidenceLabel } from '../ml/classify';
import { BinGlyph, Icon, ItemPicker } from './bits';

export type Scan = { ranked: Ranked; thumb: string; embeds: Float32Array[] };

export function ResultSheet({ scan, city, items, custom, guessFirst, onDone, onTeach, onClose }: {
  scan: Scan; city: City; items: ItemDef[]; custom: CustomItem[]; guessFirst: boolean;
  onDone: (r: { final: string; corrected: boolean; guess?: string }) => void;
  onTeach: (itemId: string) => void; onClose: () => void;
}) {
  const [guess, setGuess] = useState<string | undefined>();
  const [chosen, setChosen] = useState(scan.ranked[0].id);
  const [picking, setPicking] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const showGuess = guessFirst && !guess;

  const top = scan.ranked[0];
  const item = items.find((i) => i.id === chosen)!;
  const rule = ruleFor(city, chosen, custom);
  const bin = city.bins[rule.bin];
  const corrected = chosen !== top.id;
  const p = corrected ? 1 : top.p;

  useEffect(() => { gsap.fromTo(sheet.current, { yPercent: 100 }, { yPercent: 0, duration: 0.5, ease: 'expo.out' }); }, []);
  useEffect(() => {
    if (!hero.current) return;
    gsap.fromTo(hero.current, { scale: 0.92, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.55, ease: 'back.out(1.7)' });
    gsap.fromTo(hero.current.querySelector('.can'), { y: 14, rotate: -8 }, { y: 0, rotate: 0, duration: 0.7, ease: 'elastic.out(1, .5)' });
  }, [chosen, showGuess]);

  const close = (fn: () => void) => gsap.to(sheet.current, { yPercent: 100, duration: 0.3, ease: 'power2.in', onComplete: fn });
  const wasRight = guess ? guess === rule.bin : undefined;

  return (
    <>
      <div className="scrim" onClick={() => close(onClose)} />
      <div className="sheet" ref={sheet}>
        <div className="grab" />
        {showGuess ? (
          <div className="guess">
            <div className="item-row" style={{ marginTop: 4 }}><img className="thumb" src={scan.thumb} alt="" /><div><div className="conf">Before Binwise answers</div><h2 style={{ fontSize: 22 }}>Where were you going to put it?</h2></div></div>
            <div className="guess-grid" style={{ marginTop: 14 }}>
              {Object.entries(city.bins).map(([id, b]) => (
                <button key={id} style={{ background: b.color }} onClick={() => setGuess(id)}>{b.label}<small>{b.sub}</small></button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="binhero" ref={hero} style={{ background: bin?.color ?? '#333' }}>
              <BinGlyph color={bin?.color ?? '#333'} />
              <div><div className="lbl">{bin?.label ?? rule.bin}</div><div className="sub">{bin?.sub}</div></div>
            </div>
            {wasRight !== undefined && (
              <div className="sell" style={{ background: wasRight ? 'var(--lime)' : '#ffd9cf' }}>
                <Icon icon={wasRight ? CheckmarkCircle02Icon : Idea01Icon} size={24} />
                <div><b>{wasRight ? 'You had it right' : `Not the ${city.bins[guess!]?.label.toLowerCase()}`}</b>{wasRight ? 'Nice sorting.' : 'That would have been a wrong-bin item. Binwise just caught it.'}</div>
              </div>
            )}
            <div className="item-row">
              <img className="thumb" src={scan.thumb} alt="" />
              <div style={{ flex: 1 }}>
                <h2>{item.name}</h2>
                <div className="conf">
                  {corrected ? <>You corrected it</> : top.taught ? <><Icon icon={AiBrain01Icon} size={14} /> Learned from your photos</> : <>{confidenceLabel(p)}</>}
                  {!corrected && <span className="bar"><i style={{ width: `${Math.round(p * 100)}%` }} /></span>}
                </div>
              </div>
            </div>
            {rule.sell && city.id === 'lagos' && (
              <div className="sell"><Icon icon={MoneyBag02Icon} size={26} /><div><b>Don't bin it. Sell it.</b>Recyclers and buy-back schemes in Lagos pay for this by the kilo. Keep a bag of them.</div></div>
            )}
            <p className="why">{rule.why}</p>
            {rule.prep.length > 0 && <div className="preps">{rule.prep.map((s) => <span className="prep" key={s}><Icon icon={Tick02Icon} size={15} />{s}</span>)}</div>}

            <div className="h3">{corrected ? 'Binwise thought' : `Not a ${item.name.toLowerCase()}?`}</div>
            <div className="alts">
              {scan.ranked.filter((r) => r.id !== chosen).slice(0, 4).map((r) => (
                <button className="alt" key={r.id} onClick={() => setChosen(r.id)}>{items.find((i) => i.id === r.id)?.name}<small>{Math.round(r.p * 100)}%</small></button>
              ))}
              <button className="alt" onClick={() => setPicking(true)}>Something else…</button>
            </div>

            <div className="row">
              {corrected && <button className="btn light" onClick={() => close(() => { onDone({ final: chosen, corrected, guess }); onTeach(chosen); })}><Icon icon={AiBrain01Icon} /> Teach it</button>}
              <button className="btn dark" onClick={() => close(() => onDone({ final: chosen, corrected, guess }))}>Done</button>
            </div>
            <p className="note">{city.source}</p>
          </>
        )}
      </div>
      {picking && <ItemPicker items={items} city={city} custom={custom} onPick={(id) => { setChosen(id); setPicking(false); }} onClose={() => setPicking(false)} />}
    </>
  );
}
