// Begehungen: Teilnehmer bereinigen und aus dem Backup lesen (inspections.ts)
import { describe, expect, it } from 'vitest';
import { cleanParticipants, readInspections } from '../src/inspections.ts';

describe('Teilnehmer der Begehungen', () => {
  it('Funktion wird gekürzt, leer fällt sie weg', () => {
    expect(
      cleanParticipants([
        { name: ' Max Muster ', org: 'Musterbau GmbH', role: ' Bauleitung ' },
        { name: 'Erika Beispiel', org: '', role: '   ' },
        { name: '', org: '', role: 'nur Funktion' },
      ])
    ).toEqual([
      { name: 'Max Muster', org: 'Musterbau GmbH', role: 'Bauleitung' },
      { name: 'Erika Beispiel', org: '' },
    ]);
  });

  it('Backup: Funktion wird gelesen, ältere Begehungen ohne Funktion bleiben gleich', () => {
    expect(
      readInspections([
        { date: '2026-11-02', participants: [{ name: 'Max Muster', org: 'Musterbau GmbH', role: 'Bauleitung' }] },
        { date: '2026-11-01', participants: [{ name: 'Erika Beispiel', org: 'Amt' }, { name: 'X', role: 7 }] },
      ])
    ).toEqual([
      { date: '2026-11-01', participants: [{ name: 'Erika Beispiel', org: 'Amt' }, { name: 'X', org: '', role: '7' }] },
      { date: '2026-11-02', participants: [{ name: 'Max Muster', org: 'Musterbau GmbH', role: 'Bauleitung' }] },
    ]);
  });
});
