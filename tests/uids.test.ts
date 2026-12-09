// Feste Kennungen (db.ts, seit Etappe 4.42): Jeder neue Eintrag bekommt eine eigene uid, jede Änderung
// eine neue Änderungszeit. Seitenzahl und Vorschau eines Plans zählen nicht als Änderung.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { freshStore } from './helpers/database.ts';

const newPin = (projectId: number, planId: number) => ({
  projectId,
  planId,
  page: 1,
  x: 0.5,
  y: 0.5,
  title: '',
  notes: '',
  importance: 'mangel' as const,
  done: false,
  trade: '',
  company: '',
  foundAt: null,
  dueDate: null,
  doneAt: null,
  createdBy: null,
});

let clock = 1_000;
const tick = (to: number) => {
  clock = to;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Kennungen und Änderungszeiten', () => {
  it('vergibt eigene uids und führt updatedAt bei jeder Änderung nach', async () => {
    const store = await freshStore();
    vi.spyOn(Date, 'now').mockImplementation(() => clock);
    tick(1_000);
    const projectId = await store.addProject('P');
    const eg = await store.addPlan(projectId, 'EG', new ArrayBuffer(1), 1);
    const og = await store.addPlan(projectId, 'OG', new ArrayBuffer(1), 1);
    const input = newPin(projectId, eg);
    const pinId = await store.addPin(input);
    // addPin ergänzt das übergebene Objekt: Die App arbeitet damit weiter und speichert es später
    expect(input).toMatchObject({ uid: expect.any(String), updatedAt: 1_000, number: 1 });
    const second = await store.addPin(newPin(projectId, eg));
    const photoId = await store.addPhoto({ id: pinId, projectId }, new ArrayBuffer(1));

    const pins = await store.listPins(projectId);
    const plans = await store.listPlans(projectId);
    const photo = (await store.getPhotos(pinId))[0];
    const uids = [(await store.getProject(projectId))!.uid, ...plans.map((p) => p.uid), ...pins.map((p) => p.uid), photo.uid];
    expect(new Set(uids).size).toBe(6);
    expect(await store.uidsInUse([pins[0].uid])).toBe(true);
    expect(await store.uidsInUse(['gibt-es-nicht'])).toBe(false);

    tick(2_000);
    await store.savePin({ ...pins[0], title: 'geändert' });
    expect((await store.listPins(projectId))[0].updatedAt).toBe(2_000);

    tick(3_000);
    await store.updatePhoto(photoId, projectId, { caption: 'Süd' });
    expect((await store.getPhotos(pinId))[0].updatedAt).toBe(3_000);

    // Rückgängig: der frühere Stand gilt als neue Änderung
    tick(4_000);
    await store.restorePin({ ...pins[1] });
    expect((await store.listPins(projectId)).find((p) => p.id === second)!.updatedAt).toBe(4_000);

    // Reihenfolge: nur die verschobenen Pläne. Seitenzahl und Vorschau sind keine Änderung.
    tick(5_000);
    await store.setPlanOrder([eg, og]); // unverändert
    await store.setPlanPageCount(eg, 3);
    await store.setPlanThumb(og, new ArrayBuffer(2));
    expect((await store.listPlans(projectId)).map((p) => p.updatedAt)).toEqual([1_000, 1_000]);
    tick(6_000);
    await store.setPlanOrder([og, eg]);
    expect((await store.listPlans(projectId)).map((p) => [p.name, p.updatedAt])).toEqual([
      ['OG', 6_000],
      ['EG', 6_000],
    ]);

    // Plan austauschen: Plan und die Mängel, die dabei die Seite wechseln
    tick(7_000);
    const egPlan = (await store.getPlan(eg))!;
    await store.savePin({ ...(await store.listPins(projectId))[1], page: 3 });
    tick(8_000);
    await store.replacePlan(egPlan, 'EG neu', new ArrayBuffer(3), 1);
    expect((await store.getPlan(eg))!.updatedAt).toBe(8_000);
    expect((await store.listPins(projectId)).map((p) => [p.page, p.updatedAt])).toEqual([
      [1, 2_000], // lag schon auf Seite 1, bleibt unverändert
      [1, 8_000],
    ]);
    store.db.close();
  });

  it('eine uid kann es nur einmal geben', async () => {
    const store = await freshStore();
    const projectId = await store.addProject('P', { uid: 'fest' });
    await expect(store.addProject('Q', { uid: 'fest' })).rejects.toThrow();
    const plan = await store.addPlan(projectId, 'EG', new ArrayBuffer(1), 1, { uid: 'plan-fest' });
    await store.addPin({ ...newPin(projectId, plan), uid: 'mangel-fest' });
    await expect(store.addPin({ ...newPin(projectId, plan), uid: 'mangel-fest' })).rejects.toThrow();
    expect(await store.listPins(projectId)).toHaveLength(1);
    store.db.close();
  });
});
