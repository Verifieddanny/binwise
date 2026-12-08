import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Camera01Icon, AiBrain01Icon, ChartHistogramIcon, Location01Icon, Image01Icon, ScanIcon, WifiOffIcon } from '@hugeicons/core-free-icons';
import { CITIES, FLAG, allItems, ruleFor } from './data';
import { useStore } from './store';
import { loadModel, embed } from './ml/engine';
import { rank, meanEmbedding } from './ml/classify';
import type { Ranked } from './ml/classify';
import MODEL from '../data/model.json';
import { Icon, Toast } from './ui/bits';
import { ResultSheet, type Scan } from './ui/ResultSheet';
import { TeachView } from './ui/TeachView';
import { ImpactView } from './ui/ImpactView';

type Tab = 'scan' | 'teach' | 'impact';

export default function App() {
  const S = useStore();
  const city = CITIES.find((c) => c.id === S.city) ?? CITIES[0];
  const items = useMemo(() => allItems(S.custom), [S.custom]);
  const [tab, setTab] = useState<Tab>('scan');
  const [model, setModel] = useState<{ status: 'loading' | 'ready' | 'error'; loaded: number; total: number; device?: string; error?: string }>({ status: 'loading', loaded: 0, total: 0 });
  const [cam, setCam] = useState<'off' | 'on' | 'denied'>('off');
  const [live, setLive] = useState<Ranked | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [teachPreset, setTeachPreset] = useState<string | undefined>();
  const camBox = useRef<HTMLDivElement>(null);
  const video = useMemo(() => { const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.autoplay = true; return v; }, []);
  const recent = useRef<Float32Array[]>([]);
  const fileIn = useRef<HTMLInputElement>(null);
  const splash = useRef<HTMLDivElement>(null);

  // model
  useEffect(() => {
    loadModel((p) => setModel((m) => ({ ...m, loaded: p.loaded, total: p.total })))
      .then((device) => setModel((m) => ({ ...m, status: 'ready', device })))
      .catch((e) => setModel((m) => ({ ...m, status: 'error', error: String(e.message || e) })));
  }, []);
  useEffect(() => {
    if (model.status === 'ready' && splash.current) gsap.to(splash.current, { yPercent: -100, duration: 0.8, ease: 'expo.inOut', delay: 0.2 });
  }, [model.status]);

  // camera: one <video>, created once, moved between scan and teach
  const startCam = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
      video.srcObject = stream; await video.play(); setCam('on');
    } catch { setCam('denied'); }
  }, [video]);
  useEffect(() => { camBox.current?.prepend(video); startCam(); }, [video, startCam]);

  // live guess: embed the reticle a couple of times a second
  useEffect(() => {
    if (model.status !== 'ready' || cam !== 'on' || tab !== 'scan' || scan) return;
    let stop = false;
    const loop = async () => {
      while (!stop) {
        if (video.readyState >= 2 && !document.hidden) {
          try {
            const e = await embed(video);
            recent.current = [...recent.current.slice(-2), e];
            setLive(rank(meanEmbedding(recent.current), S.taught, items));
          } catch { /* skip */ }
        }
        await new Promise((r) => setTimeout(r, 350));
      }
    };
    loop();
    return () => { stop = true; };
  }, [model.status, cam, tab, scan, video, S.taught, items]);

  const snapshot = (src: CanvasImageSource, w: number, h: number) => {
    const c = document.createElement('canvas'); const s = Math.min(w, h) * 0.82; c.width = c.height = 160;
    c.getContext('2d')!.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 160, 160);
    return c.toDataURL('image/jpeg', 0.7);
  };

  const shoot = async () => {
    if (busy || model.status !== 'ready') return;
    if (cam !== 'on') { fileIn.current?.click(); return; }
    setBusy(true);
    try {
      const e = await embed(video);
      const embeds = [...recent.current.slice(-2), e];
      setScan({ ranked: rank(meanEmbedding(embeds), S.taught, items), thumb: snapshot(video, video.videoWidth, video.videoHeight), embeds });
    } finally { setBusy(false); }
  };

  const fromFile = async (f: File) => {
    const img = new Image(); img.src = URL.createObjectURL(f); await img.decode();
    setBusy(true);
    try { const e = await embed(img); setScan({ ranked: rank(e, S.taught, items), thumb: snapshot(img, img.naturalWidth, img.naturalHeight), embeds: [e] }); }
    finally { setBusy(false); }
  };

  const done = (r: { final: string; corrected: boolean; guess?: string }) => {
    if (!scan) return;
    const rule = ruleFor(city, r.final, S.custom);
    const it = items.find((i) => i.id === r.final);
    S.setLog((l) => [...l, { t: Date.now(), city: city.id, predicted: scan.ranked[0].id, final: r.final, p: scan.ranked[0].p, corrected: r.corrected, bin: rule.bin, guess: r.guess, kg: it?.kg ?? 0.02, sell: !!rule.sell && city.id === 'lagos', thumb: scan.thumb, test: S.testMode }]);
    // a correction is also a free example: remember those views
    if (r.corrected) S.setTaught((t) => [...t, ...scan.embeds.map((e) => ({ itemId: r.final, e: Array.from(e, (v) => +v.toFixed(5)) }))]);
    setScan(null);
  };

  const top = live?.[0];
  const topItem = top && items.find((i) => i.id === top.id);
  const topBin = top && city.bins[ruleFor(city, top.id, S.custom).bin];
  const locked = !!top && top.p > 0.45;
  const pct = model.total ? Math.min(100, (100 * model.loaded) / model.total) : 0;

  return (
    <div className="stage">
      <div className="cam" ref={camBox}>
        {cam === 'denied' && <div className="empty" style={{ position: 'absolute', left: 18, right: 18, top: '30%', zIndex: 3 }}>No camera access. You can still pick a photo with the image button, or allow the camera in your browser settings.</div>}
      </div>

      {tab === 'scan' && (
        <>
          <div className="reticle"><i /><i /><i /><i />{locked && <div className="scanline" />}</div>
          {top && topItem && !scan && (
            <div className="live"><span className="chip"><span className="bin-dot" style={{ background: topBin?.color }} />{topItem.name} · {topBin?.label}</span></div>
          )}
        </>
      )}
      {tab === 'teach' && <TeachView video={video} city={city} items={items} custom={S.custom} taught={S.taught} preset={teachPreset}
        onAddCustom={(c) => S.setCustom((x) => [...x, c])} onSave={(t) => S.setTaught((x) => [...x, ...t])}
        onClear={(id) => S.setTaught((x) => x.filter((t) => t.itemId !== id))} toast={setToast} />}
      {tab === 'impact' && <ImpactView log={S.log} city={city} items={items} custom={S.custom} guessFirst={S.guessFirst} setGuessFirst={S.setGuessFirst}
        testMode={S.testMode} setTestMode={S.setTestMode} onReset={() => S.setLog((l) => l.filter((x) => x.city !== city.id))} toast={setToast} />}

      <div className="top">
        <div className="brand"><span className="dot" />Binwise</div>
        <button className="chip" onClick={() => { const i = CITIES.indexOf(city); S.setCity(CITIES[(i + 1) % CITIES.length].id); setToast(`Rules for ${CITIES[(i + 1) % CITIES.length].name}`); }}>
          <Icon icon={Location01Icon} size={16} />{FLAG[city.id]} {city.name}
        </button>
      </div>

      {tab === 'scan' && (
        <button className="side" style={{ left: 28 }} aria-label="Pick a photo" onClick={() => fileIn.current?.click()}><Icon icon={Image01Icon} /></button>
      )}
      <div className="dock">
        {tab === 'scan' && <button className={'shutter' + (busy ? ' busy' : '')} aria-label="Scan" onClick={shoot}><span><Icon icon={ScanIcon} size={26} /></span></button>}
        <nav className="nav">
          <button className={tab === 'scan' ? 'on' : ''} onClick={() => setTab('scan')}><Icon icon={Camera01Icon} size={18} />Scan</button>
          <button className={tab === 'teach' ? 'on' : ''} onClick={() => { setTeachPreset(undefined); setTab('teach'); }}><Icon icon={AiBrain01Icon} size={18} />Teach</button>
          <button className={tab === 'impact' ? 'on' : ''} onClick={() => setTab('impact')}><Icon icon={ChartHistogramIcon} size={18} />Impact</button>
        </nav>
      </div>
      <input ref={fileIn} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) fromFile(f); e.target.value = ''; }} />

      {scan && <ResultSheet scan={scan} city={city} items={items} custom={S.custom} guessFirst={S.guessFirst} onDone={done}
        onTeach={(id) => { setTeachPreset(id); setTab('teach'); }} onClose={() => setScan(null)} />}
      {toast && <Toast text={toast} onDone={() => setToast(null)} />}

      <div className="splash" ref={splash}>
        <div className="orb" />
        <h1>Which bin?<br /><em>Binwise</em> knows.</h1>
        <p>Point your phone at anything you're about to throw away. Binwise tells you the right bin for {city.name}, and whether someone will pay you for it.</p>
        {model.status === 'error' ? <p className="err">Couldn't load the vision model: {model.error}. Check your connection and reload.</p> : (
          <>
            <div className="progress"><i style={{ width: `${pct}%` }} /></div>
            <div className="progress-meta">
              <span>{model.total ? `Downloading the vision model, once` : 'Starting up…'}</span>
              <span>{model.total ? `${(model.loaded / 1e6).toFixed(0)} / ${(model.total / 1e6).toFixed(0)} MB` : ''}</span>
            </div>
            <p style={{ fontSize: 13, marginTop: 14, display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted)' }}><Icon icon={WifiOffIcon} size={16} />Runs on your phone. Works offline after this. {MODEL.licence}.</p>
          </>
        )}
      </div>
      <div className="desk-note"><b>Best on a phone.</b>Open this page on your phone and add it to your home screen. On a laptop, the webcam or the image button works too.</div>
    </div>
  );
}
