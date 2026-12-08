import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Cancel01Icon, Search01Icon, PlusSignIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import type { City, CustomItem, ItemDef } from '../data';
import { ruleFor } from '../data';

export const Icon = ({ icon, size = 20, stroke = 1.8 }: { icon: unknown; size?: number; stroke?: number }) => (
  <HugeiconsIcon icon={icon as never} size={size} strokeWidth={stroke} />
);

/** a little bin drawing in the bin's colour */
export const BinGlyph = ({ color }: { color: string }) => (
  <svg className="can" viewBox="0 0 64 72" fill="none">
    <rect x="8" y="16" width="48" height="52" rx="8" fill="rgba(255,255,255,.16)" stroke="#fff" strokeWidth="3" />
    <rect x="4" y="8" width="56" height="10" rx="5" fill="#fff" />
    <rect x="24" y="2" width="16" height="8" rx="3" fill="#fff" />
    <path d="M22 28v30M32 28v30M42 28v30" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    <circle cx="32" cy="13" r="2" fill={color} />
  </svg>
);

/** count a number up when it appears or changes */
export function Counter({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  useEffect(() => {
    const o = { v: last.current };
    const t = gsap.to(o, { v: value, duration: 1.1, ease: 'power3.out', onUpdate: () => { if (ref.current) ref.current.textContent = o.v.toFixed(decimals); } });
    last.current = value;
    return () => { t.kill(); };
  }, [value, decimals]);
  return <span ref={ref}>{(0).toFixed(decimals)}</span>;
}

/** full-screen searchable list of items, with "teach a new item" */
export function ItemPicker({ items, city, custom, onPick, onNew, onClose, title = 'What is it?' }: {
  items: ItemDef[]; city: City; custom: CustomItem[]; title?: string;
  onPick: (id: string) => void; onNew?: (name: string, bin: string) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [bin, setBin] = useState(Object.keys(city.bins)[0]);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const t = gsap.fromTo(ref.current, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power3.out' }); return () => { t.revert(); }; }, []);
  const list = useMemo(() => items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)), [items, q]);
  return (
    <div className="picker" ref={ref}>
      <header>
        <div className="search"><Icon icon={Search01Icon} /><input autoFocus placeholder={title} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="chip" style={{ color: 'var(--ink)', background: 'var(--paper-2)', borderColor: 'transparent' }} onClick={onClose}><Icon icon={Cancel01Icon} size={18} /></button>
      </header>
      <ul>
        {onNew && (
          <li className="newitem">
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon icon={PlusSignIcon} size={18} /> Something Binwise doesn't know yet</b>
            <input placeholder="Name it, e.g. Zobo bottle" value={name} onChange={(e) => setName(e.target.value)} />
            <div className="binpick">
              {Object.entries(city.bins).map(([id, b]) => (
                <button key={id} className={bin === id ? 'on' : ''} style={{ background: b.color }} onClick={() => setBin(id)}>{b.label}</button>
              ))}
            </div>
            <button className="btn dark" disabled={!name.trim()} style={{ opacity: name.trim() ? 1 : 0.4 }} onClick={() => onNew(name.trim(), bin)}>Teach it this item <Icon icon={ArrowRight01Icon} size={18} /></button>
          </li>
        )}
        {list.map((i) => {
          const r = ruleFor(city, i.id, custom); const b = city.bins[r.bin];
          return (
            <li key={i.id}><button onClick={() => onPick(i.id)}>
              <span>{i.name}</span>
              <span className="pill" style={{ background: b?.color ?? '#555' }}>{b?.label ?? r.bin}</span>
            </button></li>
          );
        })}
      </ul>
    </div>
  );
}

export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tl = gsap.timeline({ onComplete: onDone });
    tl.fromTo(ref.current, { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out' }).to(ref.current, { y: -20, opacity: 0, duration: 0.3, delay: 2 });
    return () => { tl.kill(); };
  }, [onDone]);
  return <div className="toast" ref={ref}>{text}</div>;
}

export function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button className={'sw' + (on ? ' on' : '')} role="switch" aria-checked={on} onClick={() => onChange(!on)} />;
}
