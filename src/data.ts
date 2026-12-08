import ITEMS from '../data/items.json';
import LAGOS from '../data/cities/lagos.json';
import SF from '../data/cities/sf.json';

export type Bin = { label: string; sub: string; color: string };
export type Rule = { bin: string; why: string; prep: string[]; sell?: boolean };
export type City = { id: string; name: string; country: string; currency: string; source: string; bins: Record<string, Bin>; rules: Record<string, Rule> };
export type ItemDef = { id: string; name: string; material: string; kg: number; prompts: string[]; custom?: boolean };

export const CITIES: City[] = [LAGOS as City, SF as City];
export const FLAG: Record<string, string> = { lagos: '🇳🇬', sf: '🇺🇸' };

export function allItems(custom: CustomItem[]): ItemDef[] {
  return [...(ITEMS as ItemDef[]), ...custom.map((c) => ({ id: c.id, name: c.name, material: 'trash', kg: 0.02, prompts: [], custom: true }))];
}

export type CustomItem = { id: string; name: string; bin: string };

export function ruleFor(city: City, itemId: string, custom: CustomItem[]): Rule {
  const c = custom.find((x) => x.id === itemId);
  if (c) return { bin: c.bin, why: 'You taught Binwise this item and chose its bin.', prep: [] };
  return city.rules[itemId] ?? { bin: 'black', why: 'Not sure about this one. When in doubt, keep it out of the recycling.', prep: [] };
}
