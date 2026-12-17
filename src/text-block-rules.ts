// =============================================================
// Textbausteine: Kategorien bilden, Notiz-Bausteine ein- und austragen, Piktogramme
// =============================================================
//
// Reine Regeln ohne Fenster, damit sie sich in tests/ prüfen lassen. Das Fenster ist text-blocks.ts.
// Die Bausteine sind Stammdaten (kind 'textblock', master-entries.ts) mit Kategorie und Art:
// 'title' wird die Überschrift des Mangels, 'note' eine Zeile in den Notizen.

import { nameKey } from './master-entries.ts';
import type { MasterEntry } from './types.ts';
import tuer from './assets/textblock-icons/tuer.svg?raw';
import trockenbau from './assets/textblock-icons/trockenbau.svg?raw';
import rohr from './assets/textblock-icons/rohr.svg?raw';
import kabel from './assets/textblock-icons/kabel.svg?raw';
import brandschutzklappe from './assets/textblock-icons/brandschutzklappe.svg?raw';

export interface BlockCategory {
  name: string; // so geschrieben wie beim ersten Baustein dieser Kategorie
  titles: string[];
  notes: string[];
}

// Fasst die Bausteine nach Kategorie zusammen (Groß/klein und Umlaute egal), sortiert nach Namen
export function groupBlocks(entries: MasterEntry[]): BlockCategory[] {
  const byKey = new Map<string, BlockCategory>();
  for (const entry of entries) {
    if (entry.kind !== 'textblock' || entry.deleted) continue;
    const name = (entry.category ?? '').trim() || 'Ohne Kategorie';
    const key = nameKey(name);
    if (!byKey.has(key)) byKey.set(key, { name, titles: [], notes: [] });
    const group = byKey.get(key)!;
    (entry.blockType === 'title' ? group.titles : group.notes).push(entry.name);
  }
  const sort = (list: string[]) => list.sort((a, b) => a.localeCompare(b, 'de'));
  for (const group of byKey.values()) {
    sort(group.titles);
    sort(group.notes);
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

// Zeilen vergleichen ohne Rücksicht auf Leerzeichen am Rand und doppelte Leerzeichen
function same(a: string, b: string): boolean {
  return a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();
}

// Wo der Baustein in den Notizen steht: als eigene Zeile(n), nicht nur als Teil einer Zeile
function findBlock(lines: string[], block: string[]): number {
  for (let i = 0; i + block.length <= lines.length; i++) {
    if (block.every((line, j) => same(lines[i + j], line))) return i;
  }
  return -1;
}

export function hasNote(notes: string, text: string): boolean {
  return findBlock(notes.split('\n'), text.trim().split('\n')) >= 0;
}

// Steht der Baustein schon in den Notizen, kommt er heraus, sonst als neue Zeile ans Ende
export function toggleNote(notes: string, text: string): string {
  const block = text.trim().split('\n');
  const lines = notes.split('\n');
  const at = findBlock(lines, block);
  if (at >= 0) {
    lines.splice(at, block.length);
    return lines.join('\n').replace(/^\s*\n|\n\s*$/g, '');
  }
  const base = notes.replace(/\s+$/, '');
  return base ? `${base}\n${text.trim()}` : text.trim();
}

// Eigene Notiz einfügen: als neue Zeile ans Ende, steht sie schon da, bleibt alles, wie es ist
export function addNote(notes: string, text: string): string {
  if (!text.trim() || hasNote(notes, text)) return notes;
  return toggleNote(notes, text);
}

// Die Kategorie, zu der die Überschrift gehört (zum direkten Öffnen beim zweiten Mal)
export function categoryOfTitle(groups: BlockCategory[], title: string): BlockCategory | undefined {
  if (!title.trim()) return undefined;
  return groups.find((group) => group.titles.some((t) => same(t, title)));
}

// Piktogramme: Kategorie-Namen, die dazu passen. Andere Kategorien bekommen das allgemeine Zeichen.
const ICONS: [string, string[]][] = [
  [tuer, ['Tür', 'Türen', 'Tuer', 'Türeinbau', 'Feuerschutztür', 'Feuerschutzabschluss']],
  [trockenbau, ['Trockenbau', 'Trockenbauwand']],
  [rohr, ['Rohr', 'Rohre', 'Rohrabschottung', 'Rohrdurchführung']],
  [kabel, ['Kabel', 'Kabelabschottung', 'Kabeldurchführung']],
  [brandschutzklappe, ['Brandschutzklappe', 'Brandschutzklappen', 'BSK']],
];
const ICON_BY_NAME = new Map(ICONS.flatMap(([svg, names]) => names.map((name) => [nameKey(name), svg] as const)));

// Blatt mit Zeilen, im selben Stil wie die Piktogramme
export const GENERIC_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6h36v52H14zM22 20h20M22 30h20M22 40h12"/></svg>';

// Nur die eigenen Piktogramme (für die Mängelliste, dort ohne allgemeines Zeichen)
export function pictogram(category: string): string | undefined {
  return ICON_BY_NAME.get(nameKey(category));
}

export function categoryIcon(category: string): string {
  return pictogram(category) ?? GENERIC_ICON;
}

// ---------- Gewerk zur Kategorie ----------

// Vorgeschlagenes Gewerk je Kategorie (abgestimmt am 16.12.2026). "Tür" hat bewusst keins:
// dort wählt man das Gewerk selbst.
const CATEGORY_TRADES: Record<string, string> = {
  [nameKey('Kabel')]: 'Elektro',
  [nameKey('Rohr')]: 'Sanitär / Heizung',
  [nameKey('Trockenbau')]: 'Trockenbau',
  [nameKey('Brandschutzklappe')]: 'Lüftung',
};

// Gewerk nach der Wahl einer Kategorie. Vorgeschlagen wird nur, was es in der Gewerke-Liste gibt
// (in deren Schreibweise). Ein selbst gewähltes Gewerk bleibt stehen; ersetzt wird nur ein leeres
// oder eines, das zu einer anderen Kategorie gehört (die Kategorie wurde gewechselt).
export function tradeForCategory(category: string, current: string, trades: readonly string[]): string {
  const wanted = CATEGORY_TRADES[nameKey(category)];
  const match = wanted ? trades.find((trade) => nameKey(trade) === nameKey(wanted)) : undefined;
  if (!match) return current;
  if (!current.trim()) return match;
  const fromCategories = Object.values(CATEGORY_TRADES).map(nameKey);
  return fromCategories.includes(nameKey(current)) ? match : current;
}
