// Datenbank-Umstellungen: Eine ältere Datenbank muss beim Öffnen durch die neue App vollständig
// und ohne Datenverlust umgestellt werden (db.ts, Versionen 9 bis 13)
import { describe, expect, it } from 'vitest';
import { RETIRED_AT, TRADES, TRADES_UNTIL_4_38 } from '../src/defects.ts';
import { OCCASIONS } from '../src/control-fields.ts';
import { defaultUid } from '../src/master-entries.ts';
import type { MasterEntry } from '../src/types.ts';
import { STORES_V12, STORES_V8, STORES_V9, createOldDatabase, freshStore, loadStore } from './helpers/database.ts';

const oldPin = {
  projectId: 1,
  planId: 1,
  page: 1,
  x: 0.5,
  y: 0.5,
  notes: '',
  trade: '',
  foundAt: null,
  dueDate: null,
  doneAt: null,
  createdBy: null,
};

describe('Erster Start', () => {
  it('legt Gewerke und Veranlassung als Vorgaben an', async () => {
    const store = await freshStore();
    expect(store.db.verno).toBe(13);
    expect((await store.listMaster('trade')).map((e) => e.name).sort()).toEqual([...TRADES].sort());
    expect((await store.listMaster('occasion')).map((e) => e.name)).toEqual(OCCASIONS);
    expect(await store.listMaster('company')).toEqual([]);
    store.db.close();
  });
});

describe('Umstellung von Version 8 (vor Etappe 4.24)', () => {
  it('setzt die alten Stufen um und füllt Gewerke, Firmen, Personen und Veranlassung', async () => {
    await createOldDatabase(8, STORES_V8, async (db) => {
      await db.table('projects').add({ id: 1, name: 'Alt', createdAt: 1, updatedAt: 1, nextDefectNumber: 4, division: null });
      await db.table('defects').bulkAdd([
        { ...oldPin, id: 1, number: 1, title: 'A', importance: 'wichtig', done: false, company: 'Musterbau GmbH' },
        { ...oldPin, id: 2, number: 2, title: 'B', importance: 'relevant', done: true, company: ' musterbau  gmbh ' },
        { ...oldPin, id: 3, number: 3, title: 'C', importance: 'hinweis', done: false, company: '' },
      ]);
      await db.table('reportSettings').add({
        projectId: 1,
        inspections: [
          {
            date: '2026-11-01',
            participants: [
              { name: 'Max Muster', org: 'Musterbau GmbH' },
              { name: 'Erika Amt', org: 'Stadt Musterstadt' },
              { name: 'max muster', org: 'MUSTERBAU GMBH' }, // dieselbe Person
              { name: 'Ohne Firma', org: '' },
              { name: '  ', org: 'Nur Firma' }, // ohne Namen: weder Person noch Firma
            ],
          },
        ],
      });
    });
    const store = await loadStore();
    const pins = await store.listPins(1);
    expect(pins.map((p) => [p.number, p.importance, p.done])).toEqual([
      [1, 'mangel', false],
      [2, 'intern', true],
      [3, 'hinweis', false],
    ]);
    // Die Mängel behalten ihre Firma als Text
    expect(pins[1].company).toBe(' musterbau  gmbh ');

    const trades = await store.listMaster('trade');
    expect(trades).toHaveLength(TRADES.length);
    expect(trades.every((t) => t.uid.startsWith('vorgabe:trade:'))).toBe(true);

    const companies = await store.listMaster('company');
    expect(companies.map((c) => c.name)).toEqual(['Musterbau GmbH', 'Stadt Musterstadt']);

    const names = await store.companyNames();
    const persons = (await store.listMaster('person')).map((p) => `${p.name} (${p.companyUid ? names.get(p.companyUid) : '-'})`);
    expect(persons).toEqual(['Erika Amt (Stadt Musterstadt)', 'Max Muster (Musterbau GmbH)', 'Ohne Firma (-)']);

    expect((await store.listMaster('occasion')).map((e) => e.name)).toEqual(OCCASIONS);
    expect((await store.getProject(1))?.nextDefectNumber).toBe(4);
    store.db.close();
  });
});

describe('Umstellung von Version 9 (Gewerke-Tabelle, Etappe 4.24 bis 4.28)', () => {
  it('übernimmt eigene Gewerke und merkt gelöschte Vorgaben als gelöscht', async () => {
    await createOldDatabase(9, STORES_V9, async (db) => {
      const kept = TRADES_UNTIL_4_38.filter((name) => name !== 'Dach');
      await db.table('trades').bulkAdd([...kept, 'Brandschutz', 'brandschutz'].map((name) => ({ name })));
    });
    const store = await loadStore();
    const all = await store.allMasterEntries();

    const dach = all.find((e) => e.uid === 'vorgabe:trade:dach');
    expect(dach?.deleted).toBe(true);
    expect(dach?.updatedAt).toBeGreaterThan(0); // damit der Lösch-Vermerk beim Abgleich gewinnt

    const own = all.filter((e) => e.kind === 'trade' && e.name.toLowerCase() === 'brandschutz');
    expect(own).toHaveLength(1);
    expect(own[0].uid.startsWith('vorgabe:')).toBe(false);

    // Die Veranlassung (neu in Version 12) darf von der Umstellung der Gewerke nicht gelöscht werden
    const occasions = all.filter((e) => e.kind === 'occasion');
    expect(occasions.map((e) => [e.name, e.deleted])).toEqual(OCCASIONS.map((name) => [name, false]));
    store.db.close();
  });
});

describe('Umstellung von Version 12 (kürzere Gewerke-Liste, Etappe 4.39)', () => {
  const old = (name: string, extra: Partial<MasterEntry> = {}): MasterEntry => ({
    uid: defaultUid('trade', name),
    kind: 'trade',
    name,
    updatedAt: 0,
    deleted: false,
    ...extra,
  });

  it('löscht unveränderte, unbenutzte alte Vorgaben und behält, was benutzt oder geändert ist', async () => {
    await createOldDatabase(12, STORES_V12, async (db) => {
      await db.table('masterData').bulkAdd([
        old('Rohbau'),
        old('Dach'), // benutzt in einem Punkt
        old('Estrich'), // unverändert, unbenutzt
        old('Fliesen', { name: 'Fliesenleger', updatedAt: 5 }), // umbenannt
        old('Fassade', { deleted: true, updatedAt: 7 }), // schon früher gelöscht
        { uid: 'eigen-1', kind: 'trade', name: 'Brandschutz', updatedAt: 3, deleted: false },
      ]);
      await db.table('defects').add({ ...oldPin, id: 1, number: 1, title: 'A', importance: 'mangel', done: false, trade: ' dach ', company: '' });
    });
    const store = await loadStore();
    const all = new Map((await store.allMasterEntries()).map((e) => [e.uid, e]));

    expect(all.get('vorgabe:trade:estrich')).toMatchObject({ deleted: true, updatedAt: RETIRED_AT });
    expect(all.get('vorgabe:trade:dach')).toMatchObject({ deleted: false, updatedAt: 0 });
    expect(all.get('vorgabe:trade:fliesen')).toMatchObject({ name: 'Fliesenleger', deleted: false });
    expect(all.get('vorgabe:trade:fassade')).toMatchObject({ deleted: true, updatedAt: 7 });
    // Was es auf dem Gerät nie gab, kommt als Lösch-Vermerk dazu
    expect(all.get('vorgabe:trade:schlosser')).toMatchObject({ deleted: true, updatedAt: RETIRED_AT });

    const names = (await store.listMaster('trade')).map((e) => e.name).sort();
    expect(names).toEqual([...TRADES, 'Dach', 'Fliesenleger', 'Brandschutz'].sort());
    store.db.close();
  });

  it('eine alte Listen-Datei bringt die früheren Vorgaben nicht zurück', async () => {
    const oldFile = TRADES_UNTIL_4_38.map((name) => old(name));
    const expected = [...TRADES].sort();

    const fresh = await freshStore(); // neu installiert
    await fresh.mergeMaster(oldFile);
    expect((await fresh.listMaster('trade')).map((e) => e.name).sort()).toEqual(expected);
    fresh.db.close();

    await createOldDatabase(12, STORES_V12, (db) => db.table('masterData').bulkAdd(oldFile)); // umgestellt
    const updated = await loadStore();
    await updated.mergeMaster(oldFile);
    expect((await updated.listMaster('trade')).map((e) => e.name).sort()).toEqual(expected);
    updated.db.close();
  });
});
