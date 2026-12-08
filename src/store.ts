// Everything stays on the phone (localStorage). Nothing is uploaded.
import { useEffect, useState } from 'react';
import type { CustomItem } from './data';
import type { Taught } from './ml/classify';

export type LogEntry = {
  t: number; city: string; predicted: string; final: string; p: number; corrected: boolean;
  bin: string; guess?: string; kg: number; sell?: boolean; thumb?: string; test?: boolean;
};

function useStored<T>(key: string, init: T) {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(key); return s ? (JSON.parse(s) as T) : init; } catch { return init; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or blocked: keep going in memory */ } }, [key, v]);
  return [v, setV] as const;
}

export function useStore() {
  const [city, setCity] = useStored('bw.city', 'lagos');
  const [log, setLog] = useStored<LogEntry[]>('bw.log', []);
  const [taught, setTaught] = useStored<Taught[]>('bw.taught', []);
  const [custom, setCustom] = useStored<CustomItem[]>('bw.custom', []);
  const [guessFirst, setGuessFirst] = useStored('bw.guess', false);
  const [testMode, setTestMode] = useStored('bw.test', false);
  return { city, setCity, log, setLog, taught, setTaught, custom, setCustom, guessFirst, setGuessFirst, testMode, setTestMode };
}
export type Store = ReturnType<typeof useStore>;
