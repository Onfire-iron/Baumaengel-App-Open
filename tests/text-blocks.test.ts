// Textbausteine: Kategorien bilden, Notizen ein- und austragen, Piktogramme (text-block-rules.ts)
import { describe, expect, it } from 'vitest';
import {
  GENERIC_ICON,
  addNote,
  categoryIcon,
  categoryOfTitle,
  groupBlocks,
  hasNote,
  pictogram,
  toggleNote,
  tradeForCategory,
} from '../src/text-block-rules.ts';
import type { MasterEntry } from '../src/types.ts';

let n = 0;
const block = (category: string, blockType: 'title' | 'note', name: string, deleted = false): MasterEntry => ({
  uid: `b${n++}`,
  kind: 'textblock',
  name,
  category,
  blockType,
  updatedAt: 1,
  deleted,
});

describe('groupBlocks', () => {
  it('fasst nach Kategorie zusammen, Groß/klein egal, ohne Gelöschte, sortiert', () => {
    const groups = groupBlocks([
      block('Tür', 'note', 'Tür verkeilt'),
      block('Rohr', 'title', 'Mangel Rohrabschottung'),
      block('tür', 'title', 'Mangel Türeinbau'),
      block('Tür', 'note', 'Bodenspalt zu groß'),
      block('Tür', 'note', 'Alt', true),
      { uid: 'g', kind: 'trade', name: 'Rohbau', updatedAt: 0, deleted: false },
    ]);
    expect(groups).toEqual([
      { name: 'Rohr', titles: ['Mangel Rohrabschottung'], notes: [] },
      { name: 'Tür', titles: ['Mangel Türeinbau'], notes: ['Bodenspalt zu groß', 'Tür verkeilt'] },
    ]);
    expect(categoryOfTitle(groups, ' Mangel  Türeinbau ')?.name).toBe('Tür');
    expect(categoryOfTitle(groups, 'Eigene Überschrift')).toBeUndefined();
    expect(categoryOfTitle(groups, '')).toBeUndefined();
  });
});

describe('toggleNote', () => {
  it('fügt als neue Zeile an und nimmt beim zweiten Mal wieder heraus', () => {
    let notes = toggleNote('', 'Tür verkeilt');
    expect(notes).toBe('Tür verkeilt');
    notes = toggleNote(notes, 'Bodenspalt zu groß');
    expect(notes).toBe('Tür verkeilt\nBodenspalt zu groß');
    expect(hasNote(notes, 'Bodenspalt zu groß')).toBe(true);
    notes = toggleNote(notes, 'Tür verkeilt');
    expect(notes).toBe('Bodenspalt zu groß');
    expect(toggleNote(notes, 'Bodenspalt zu groß')).toBe('');
  });

  it('lässt selbst Geschriebenes stehen und erkennt nur ganze Zeilen', () => {
    const own = 'Im 2. OG, Achse C\nTür verkeilt, Keil entfernt';
    expect(hasNote(own, 'Tür verkeilt')).toBe(false);
    const added = toggleNote(own + '\n\n', 'Tür verkeilt');
    expect(added).toBe(own + '\nTür verkeilt');
    expect(toggleNote(added, 'Tür verkeilt')).toBe(own);
    // Leerzeichen am Rand zählen nicht
    expect(hasNote('  Tür   verkeilt ', 'Tür verkeilt')).toBe(true);
  });

  it('kommt mit Bausteinen über mehrere Zeilen zurecht', () => {
    const text = 'Abschottung offen.\nNach Zulassung schließen.';
    const notes = toggleNote('Vorher', text);
    expect(hasNote(notes, text)).toBe(true);
    expect(toggleNote(notes, text)).toBe('Vorher');
  });
});

describe('addNote (eigene Notiz)', () => {
  it('hängt an und nimmt nie heraus', () => {
    const notes = addNote('Tür verkeilt', 'Brandschott prüfen');
    expect(notes).toBe('Tür verkeilt\nBrandschott prüfen');
    expect(addNote(notes, 'Brandschott prüfen')).toBe(notes); // schon da: bleibt, statt zu verschwinden
    expect(addNote(notes, '  ')).toBe(notes);
    expect(addNote('', 'Erste Zeile')).toBe('Erste Zeile');
  });
});

describe('categoryIcon', () => {
  it('findet die Piktogramme auch unter anderen Schreibweisen', () => {
    expect(categoryIcon('Tür')).toBe(categoryIcon('Türeinbau'));
    expect(categoryIcon('TÜR')).toContain('<svg');
    for (const name of ['Tür', 'Rohr', 'Kabel', 'Trockenbau', 'Brandschutzklappe']) {
      expect(categoryIcon(name), name).not.toBe(GENERIC_ICON);
    }
    expect(new Set(['Tür', 'Rohr', 'Kabel', 'Trockenbau', 'Brandschutzklappe'].map(categoryIcon)).size).toBe(5);
    expect(categoryIcon('Fenster')).toBe(GENERIC_ICON);
  });

  it('für die Mängelliste nur die eigenen Piktogramme, kein allgemeines Zeichen', () => {
    expect(pictogram('Kabelabschottung')).toBe(categoryIcon('Kabel'));
    expect(pictogram('Fenster')).toBeUndefined();
  });
});

describe('tradeForCategory (Gewerk zur Kategorie)', () => {
  const TRADES = ['Rohbau', 'Trockenbau', 'Sanitär / Heizung', 'Lüftung', 'Elektro'];

  it('wählt bei leerem Gewerk das passende vor', () => {
    expect(tradeForCategory('Kabel', '', TRADES)).toBe('Elektro');
    expect(tradeForCategory('Rohr', '', TRADES)).toBe('Sanitär / Heizung');
    expect(tradeForCategory('Trockenbau', '', TRADES)).toBe('Trockenbau');
    expect(tradeForCategory('Brandschutzklappe', '', TRADES)).toBe('Lüftung');
    expect(tradeForCategory('kabel ', '', TRADES)).toBe('Elektro'); // Schreibweise der Kategorie egal
  });

  it('wählt bei Tür nichts vor und lässt ein vorhandenes Gewerk stehen', () => {
    expect(tradeForCategory('Tür', '', TRADES)).toBe('');
    expect(tradeForCategory('Tür', 'Elektro', TRADES)).toBe('Elektro');
  });

  it('lässt ein selbst gewähltes Gewerk stehen, ersetzt aber das einer anderen Kategorie', () => {
    expect(tradeForCategory('Kabel', 'Rohbau', TRADES)).toBe('Rohbau');
    expect(tradeForCategory('Rohr', 'Elektro', TRADES)).toBe('Sanitär / Heizung'); // von Kabel zu Rohr gewechselt
  });

  it('schlägt nur vor, was in der Gewerke-Liste steht, in deren Schreibweise', () => {
    expect(tradeForCategory('Kabel', '', ['Rohbau'])).toBe('');
    expect(tradeForCategory('Kabel', '', ['ELEKTRO'])).toBe('ELEKTRO');
  });
});
