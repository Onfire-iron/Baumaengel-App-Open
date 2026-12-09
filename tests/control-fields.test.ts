// Angaben zur Baukontrolle: Aufzählungen erkennen, Vorgaben, begangene Gebäudeteile
import { describe, expect, it } from 'vitest';
import {
  OCCASIONS,
  REQUIRED_PROOFS,
  addAreaLine,
  hasOwnProofs,
  inspectedAreasOf,
  isBulletLine,
  occasionOf,
  parseBullets,
  requiredProofsOf,
} from '../src/control-fields.ts';

describe('parseBullets', () => {
  it('erkennt Aufzählungszeichen und lässt leere Zeilen weg', () => {
    expect(parseBullets('Pläne vom 01.11.\n• Grundriss EG\n- Schnitt A\r\n– Ansicht Nord\n\n  \nSchluss')).toEqual([
      { bullet: false, text: 'Pläne vom 01.11.' },
      { bullet: true, text: 'Grundriss EG' },
      { bullet: true, text: 'Schnitt A' },
      { bullet: true, text: 'Ansicht Nord' },
      { bullet: false, text: 'Schluss' },
    ]);
  });

  it('ein Bindestrich im Wort ist keine Aufzählung', () => {
    expect(parseBullets('-Rohbau\nBrand-schutz')).toEqual([
      { bullet: false, text: '-Rohbau' },
      { bullet: false, text: 'Brand-schutz' },
    ]);
  });

  it('kommt mit leeren Werten zurecht', () => {
    expect(parseBullets(undefined)).toEqual([]);
    expect(parseBullets(null)).toEqual([]);
    expect(parseBullets('• ')).toEqual([]);
  });

  it('isBulletLine', () => {
    expect(isBulletLine('• Text')).toBe(true);
    expect(isBulletLine('  - Text')).toBe(true);
    expect(isBulletLine('Text')).toBe(false);
  });
});

describe('occasionOf', () => {
  it('nimmt die Vorgabe nur, solange nichts eingetragen wurde', () => {
    expect(occasionOf({})).toBe(OCCASIONS[0]);
    expect(occasionOf({ occasion: '' })).toBe(''); // bewusst geleert
    expect(occasionOf({ occasion: 'Eigene' })).toBe('Eigene');
  });
});

describe('Vorzulegende Unterlagen', () => {
  it('nimmt die Liste aus dem bisherigen Bericht, solange keine eigene da ist', () => {
    const items = parseBullets(REQUIRED_PROOFS);
    expect(items).toHaveLength(9);
    expect(items.every((line) => line.bullet)).toBe(true);
    expect(items[0].text).toBe('Feuer- und Rauchschutztüren sowie Rauchschutzvorhänge');
    for (const requiredProofs of [undefined, '', '  \n ']) {
      expect(requiredProofsOf({ requiredProofs })).toBe(REQUIRED_PROOFS);
      expect(hasOwnProofs({ requiredProofs })).toBe(false);
    }
    expect(requiredProofsOf({ requiredProofs: '• Nur eins' })).toBe('• Nur eins');
    expect(hasOwnProofs({ requiredProofs: '• Nur eins' })).toBe(true);
    expect(hasOwnProofs({ requiredProofs: REQUIRED_PROOFS + '\n' })).toBe(false);
  });
});

describe('Begangene Gebäudeteile', () => {
  const plans = [
    { id: 1, name: 'Ebene 2' },
    { id: 2, name: 'Ebene 3' },
  ];

  it('übernimmt früher gewählte Pläne, solange kein Text eingetragen ist', () => {
    expect(inspectedAreasOf({ inspectedPlanIds: [2, 1, 99] }, plans)).toBe('• Ebene 2\n• Ebene 3');
    expect(inspectedAreasOf({}, plans)).toBe('');
    expect(inspectedAreasOf({ inspectedPlanIds: [1], inspectedAreas: '' }, plans)).toBe(''); // bewusst geleert
    expect(inspectedAreasOf({ inspectedAreas: '• Text' }, plans)).toBe('• Text');
  });

  it('fügt Pläne mit Datum an, am selben Datum in derselben Zeile', () => {
    let text = addAreaLine('', '21.07.2026', 'Ebene 3');
    expect(text).toBe('• 21.07.2026: Ebene 3');
    text = addAreaLine(text, '21.07.2026', 'Ebene 4');
    expect(text).toBe('• 21.07.2026: Ebene 3, Ebene 4');
    expect(addAreaLine(text, '21.07.2026', 'Ebene 3')).toBe(text); // schon drin
    // Nach einem Zusatz oder an einem anderen Tag: neue Zeile
    text = addAreaLine(text + ' – Ausführungszustand zur Schließung Decke\n', '21.07.2026', 'Ebene 5');
    expect(text).toBe('• 21.07.2026: Ebene 3, Ebene 4 – Ausführungszustand zur Schließung Decke\n• 21.07.2026: Ebene 5');
    expect(addAreaLine(text, '04.08.2026', 'Ebene 5').split('\n').at(-1)).toBe('• 04.08.2026: Ebene 5');
    // Ohne Begehung kein Datum, dann immer eine eigene Zeile
    expect(addAreaLine('• EG', '', 'OG')).toBe('• EG\n• OG');
  });
});
