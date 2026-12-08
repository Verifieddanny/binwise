import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowDown01Icon, Delete02Icon, AiBrain01Icon } from '@hugeicons/core-free-icons';
import type { City, CustomItem, ItemDef } from '../data';
import { ruleFor } from '../data';
import type { Taught } from '../ml/classify';
import { embed } from '../ml/engine';
import { Icon, ItemPicker } from './bits';

const TARGET = 15;

/** Teach mode: hold the button, turn the item slowly; ~15 views become this item's examples on this phone. */
export function TeachView({ video, city, items, custom, taught, preset, onAddCustom, onSave, onClear, toast }: {
  video: HTMLVideoElement | null; city: City; items: ItemDef[]; custom: CustomItem[]; taught: Taught[]; preset?: string;
  onAddCustom: (c: CustomItem) => void; onSave: (t: Taught[]) => void; onClear: (itemId: string) => void; toast: (s: string) => void;
}) {
  const [itemId, setItemId] = useState<string | undefined>(preset);
  const [picking, setPicking] = useState(false);
  const [holding, setHolding] = useState(false);
  const [n, setN] = useState(0);
  const camBox = useRef<HTMLDivElement>(null);
  const buf = useRef<Taught[]>([]);
  const timer = useRef<number | null>(null);
  const page = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => { const ctx = gsap.context(() => { gsap.from(page.current!.children, { y: 24, opacity: 0, stagger: 0.06, duration: 0.5, ease: 'power3.out' }); }, page); return () => ctx.revert(); }, []);
  // show the one camera feed inside the teach frame
  useEffect(() => {
    if (!video || !camBox.current) return;
    const parent = video.parentElement; camBox.current.appendChild(video);
    return () => { parent?.appendChild(video); };
  }, [video]);

  const item = items.find((i) => i.id === itemId);
  const counts = taught.reduce<Record<string, number>>((a, t) => ((a[t.itemId] = (a[t.itemId] || 0) + 1), a), {});

  const start = () => {
    if (!itemId || !video) { if (!itemId) setPicking(true); return; }
    setHolding(true); buf.current = []; setN(0);
    const tick = async () => {
      if (buf.current.length >= TARGET) return stop();
      try { const e = await embed(video); buf.current.push({ itemId, e: Array.from(e, (v) => +v.toFixed(5)) }); setN(buf.current.length); } catch { /* skip a frame */ }
      timer.current = window.setTimeout(tick, 220);
    };
    tick();
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current); timer.current = null;
    setHolding(false);
    if (buf.current.length >= 5) { onSave(buf.current); toast(`Learned: ${item?.name} (${buf.current.length} views)`); }
    else if (buf.current.length) toast('Hold a little longer: at least 5 views');
    buf.current = [];
  };

  const C = 2 * Math.PI * 38;
  return (
    <div className="page" ref={page}>
      <h1>Teach it something new</h1>
      <p className="lede">Binwise doesn't know an item, or keeps getting it wrong? Show it. Hold the button and turn the item slowly. It learns on this phone, in seconds, and nothing is uploaded.</p>
      <button className="picker-btn" onClick={() => setPicking(true)}>
        <span>{item ? item.name : 'Choose the item'}</span><Icon icon={ArrowDown01Icon} />
      </button>
      <div className="teach-cam" ref={camBox}>
        <div className="ring">
          <svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" stroke="rgba(255,255,255,.25)" strokeWidth="5" fill="none" />
            <circle cx="42" cy="42" r="38" stroke="var(--lime)" strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - n / TARGET)} style={{ transition: 'stroke-dashoffset .2s' }} /></svg>
          <button className={holding ? 'hold' : ''} onPointerDown={start} onPointerUp={stop} onPointerLeave={() => holding && stop()} onContextMenu={(e) => e.preventDefault()}>
            {holding ? `${n}/${TARGET}` : 'HOLD'}
          </button>
        </div>
      </div>

      <div className="h3" style={{ color: 'var(--muted)' }}>What it has learned from you</div>
      {Object.keys(counts).length === 0 ? <div className="empty">Nothing yet. Try a pure-water sachet, or anything it got wrong.</div> : (
        <div className="list">
          {Object.entries(counts).map(([id, c]) => {
            const it = items.find((i) => i.id === id); const b = city.bins[ruleFor(city, id, custom).bin];
            return (
              <div className="li" key={id}>
                <div style={{ width: 46, height: 46, borderRadius: 12, display: 'grid', placeItems: 'center', background: '#2a2d22' }}><Icon icon={AiBrain01Icon} /></div>
                <div className="t"><b>{it?.name ?? id}</b><span>{c} views</span></div>
                <span className="pill" style={{ background: b?.color }}>{b?.label}</span>
                <button onClick={() => onClear(id)} aria-label="Forget"><Icon icon={Delete02Icon} size={18} /></button>
              </div>
            );
          })}
        </div>
      )}
      {picking && (
        <ItemPicker items={items} city={city} custom={custom} title="Which item are you teaching?"
          onPick={(id) => { setItemId(id); setPicking(false); }}
          onNew={(name, bin) => { const c = { id: 'custom_' + name.toLowerCase().replace(/\W+/g, '_') + '_' + Date.now().toString(36), name, bin }; onAddCustom(c); setItemId(c.id); setPicking(false); }}
          onClose={() => setPicking(false)} />
      )}
    </div>
  );
}
