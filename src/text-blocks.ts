// =============================================================
// Fenster "Textbaustein"
// =============================================================
//
// Erst die Kategorien als Kacheln mit Piktogramm, dann die Bausteine der gewählten Kategorie:
// - Überschrift: eine davon wird die Überschrift des Mangels. Hat die Kategorie genau eine, wird sie
//   beim Antippen der Kategorie gleich eingesetzt (wenn noch keine eigene Überschrift dasteht).
// - Notizen: Antippen fügt den Baustein als Zeile an, nochmal Antippen nimmt ihn wieder heraus.
//   Darunter eine Zeile für eine eigene Notiz (seit 4.59): "Einfügen" schreibt sie nur in diesen Mangel,
//   "Als Baustein merken" legt sie zusätzlich als Notiz-Baustein der Kategorie an. "Bearbeiten" neben
//   "Notizen" lässt Notiz-Bausteine löschen (nur ein Lösch-Vermerk; Notizen, in denen sie stehen, bleiben,
//   und die Excel-Vorlage bringt gelöschte Bausteine beim nächsten Einlesen zurück).
// - Gewerk: Beim Antippen einer Kategorie wird das passende Gewerk vorgewählt (tradeForCategory,
//   z. B. Kabel → Elektro). Antippen wählt ein anderes, nochmal Antippen nimmt es heraus.
// - Firma: die Firma, die den Mangel beseitigen soll. Der Knopf öffnet das Auswahlfenster
//   (choice-dialog.ts, liegt über diesem Fenster) mit Suche, Hinzufügen und "Keine Firma".
// Jede Änderung geht sofort an den Mangel (main.ts speichert und merkt sie für Rückgängig).
// Die Bausteine kommen aus den Stammdaten, gefüllt über "Listen importieren" (Excel-Vorlage).
// Regeln und Piktogramme: text-block-rules.ts. Die alte Tabelle textBlocks wird hier nicht mehr benutzt.

import * as store from './db.ts';
import { openChoiceDialog } from './choice-dialog.ts';
import { closeOnOutsideTap } from './outside-tap.ts';
import { nameKey } from './master-entries.ts';
import { setStatus } from './status.ts';
import { addNote, categoryIcon, categoryOfTitle, groupBlocks, hasNote, pictogram, toggleNote, tradeForCategory } from './text-block-rules.ts';
import type { BlockCategory } from './text-block-rules.ts';

export interface BlockTarget {
  title: string;
  notes: string;
  trade: string;
  company: string;
}

export type BlockChange = Partial<BlockTarget>;

const dialog = document.getElementById('text-blocks-dialog') as HTMLElement;
const heading = document.getElementById('text-blocks-title') as HTMLElement;
const backBtn = document.getElementById('text-blocks-back') as HTMLButtonElement;
const categoryGrid = document.getElementById('text-blocks-categories') as HTMLElement;
const detail = document.getElementById('text-blocks-detail') as HTMLElement;
const titleChips = document.getElementById('text-blocks-titles') as HTMLElement;
const noteChips = document.getElementById('text-blocks-notes') as HTMLElement;
const tradeChips = document.getElementById('text-blocks-trades') as HTMLElement;
const hint = document.getElementById('text-blocks-hint') as HTMLElement;
const companyBtn = document.getElementById('text-blocks-company') as HTMLButtonElement;
const companyName = document.getElementById('text-blocks-company-name') as HTMLElement;
const notesEditBtn = document.getElementById('text-blocks-notes-edit') as HTMLButtonElement;
const ownInput = document.getElementById('text-blocks-own') as HTMLInputElement;
const ownAddBtn = document.getElementById('text-blocks-own-add') as HTMLButtonElement;
const ownSaveBtn = document.getElementById('text-blocks-own-save') as HTMLButtonElement;

let groups: BlockCategory[] = [];
let trades: string[] = []; // Namen aus der Gewerke-Liste
let target: BlockTarget = { title: '', notes: '', trade: '', company: '' };
let onChange: (change: BlockChange) => void = () => {};
let shown: BlockCategory | null = null;
let editingNotes = false; // "Bearbeiten" bei den Notizen: Antippen löscht den Baustein

// Lädt die Bausteine. Die Mängelliste braucht sie ohne Warten, darum bleiben sie hier bereit
// (main.ts lädt sie beim Öffnen eines Projekts, das Fenster bei jedem Öffnen neu).
export async function loadBlockGroups(): Promise<void> {
  groups = groupBlocks(await store.listMaster('textblock'));
}

// Piktogramm zur Überschrift eines Mangels, wenn sie aus einer Kategorie mit eigenem Bild stammt
export function pictogramForTitle(title: string): string | undefined {
  const group = categoryOfTitle(groups, title);
  return group && pictogram(group.name);
}

export async function openTextBlocks(current: BlockTarget, change: (change: BlockChange) => void): Promise<void> {
  await loadBlockGroups();
  trades = (await store.listMaster('trade')).map((entry) => entry.name);
  target = { ...current };
  onChange = change;
  // Gehört die Überschrift schon zu einer Kategorie, gleich deren Bausteine zeigen
  const known = categoryOfTitle(groups, target.title);
  if (known) showCategory(known);
  else showCategories();
  dialog.hidden = false;
}

function apply(change: BlockChange) {
  Object.assign(target, change);
  onChange(change);
}

function showCategories() {
  shown = null;
  heading.textContent = 'Textbaustein';
  backBtn.hidden = true;
  detail.hidden = true;
  categoryGrid.hidden = false;
  categoryGrid.replaceChildren();
  const current = categoryOfTitle(groups, target.title);
  for (const group of groups) {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'choice block-category' + (group === current ? ' selected' : '');
    const icon = document.createElement('span');
    icon.className = 'block-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = categoryIcon(group.name); // feste Dateien aus dem Projekt, kein Text von außen
    const name = document.createElement('span');
    name.className = 'choice-name';
    name.textContent = group.name;
    tile.append(icon, name);
    tile.addEventListener('click', () => pickCategory(group));
    categoryGrid.append(tile);
  }
  hint.textContent = groups.length
    ? 'Kategorie wählen.'
    : 'Noch keine Textbausteine. Sie kommen über „Sichern und Importieren“ → „Listen importieren“ auf der Startseite (Excel-Vorlage, Reiter „Textbausteine“).';
}

function pickCategory(group: BlockCategory) {
  // Die einzige Überschrift gleich einsetzen, aber keine selbst geschriebene überschreiben
  const fromBlocks = !target.title.trim() || categoryOfTitle(groups, target.title);
  if (group.titles.length === 1 && fromBlocks && target.title !== group.titles[0]) apply({ title: group.titles[0] });
  const trade = tradeForCategory(group.name, target.trade, trades);
  const preselected = trade !== target.trade; // nur sagen, wenn die App das Gewerk gerade gesetzt hat
  if (preselected) apply({ trade });
  showCategory(group);
  if (preselected) hint.textContent = `Gewerk „${trade}“ ist vorgewählt, ändern mit einem Tipp. ${NOTES_HINT}`;
}

const NOTES_HINT = 'Notizen: Antippen fügt hinzu, nochmal Antippen nimmt wieder heraus.';

function showCategory(group: BlockCategory) {
  shown = group;
  setEditingNotes(false);
  ownInput.value = '';
  updateOwnButtons();
  heading.textContent = group.name;
  backBtn.hidden = false;
  categoryGrid.hidden = true;
  detail.hidden = false;
  renderChips();
  hint.textContent = NOTES_HINT;
}

function renderChips() {
  if (!shown) return;
  titleChips.replaceChildren(
    ...shown.titles.map((text) =>
      chip(text, text === target.title, () => apply({ title: text === target.title ? '' : text }))
    )
  );
  noteChips.replaceChildren(
    ...shown.notes.map((text) =>
      editingNotes
        ? deletableChip(text)
        : chip(text, hasNote(target.notes, text), () => apply({ notes: toggleNote(target.notes, text) }))
    )
  );
  // Ein Gewerk, das nicht (mehr) in der Liste steht, bleibt sichtbar, damit man es abwählen kann
  const tradeNames = target.trade && !trades.includes(target.trade) ? [...trades, target.trade] : trades;
  tradeChips.replaceChildren(
    ...tradeNames.map((name) =>
      chip(name, name === target.trade, () => {
        apply({ trade: name === target.trade ? '' : name });
        hint.textContent = NOTES_HINT; // "ist vorgewählt" stimmt nach eigener Wahl nicht mehr
      })
    )
  );
  titleChips.previousElementSibling!.toggleAttribute('hidden', !shown.titles.length);
  // Die Überschrift "Notizen" bleibt wegen der eigenen Notiz immer, "Bearbeiten" nur mit Bausteinen
  notesEditBtn.hidden = !shown.notes.length;
  if (!shown.notes.length && editingNotes) setEditingNotes(false);
  tradeChips.previousElementSibling!.toggleAttribute('hidden', !tradeNames.length);
  companyName.textContent = target.company || 'Firma wählen';
  companyName.classList.toggle('empty', !target.company);
}

function chip(text: string, active: boolean, onTap: () => void): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn soft suggestion block-chip' + (active ? ' active' : '');
  btn.setAttribute('aria-pressed', String(active));
  btn.textContent = text;
  btn.addEventListener('click', () => {
    onTap();
    renderChips();
  });
  return btn;
}

// Im Bearbeiten: Antippen löscht den Notiz-Baustein (nach Rückfrage)
function deletableChip(text: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn soft suggestion block-chip deletable';
  btn.textContent = text;
  btn.setAttribute('aria-label', `Baustein „${text}“ löschen`);
  btn.addEventListener('click', () => {
    deleteNoteBlock(text).catch((err) => {
      console.error(err);
      setStatus('Der Baustein ließ sich nicht löschen.');
    });
  });
  return btn;
}

function setEditingNotes(value: boolean) {
  editingNotes = value;
  notesEditBtn.textContent = value ? 'Bearbeiten beenden' : 'Bearbeiten';
  notesEditBtn.setAttribute('aria-pressed', String(value));
  noteChips.classList.toggle('editing', value);
  if (value) hint.textContent = 'Notiz-Baustein antippen, um ihn zu löschen.';
  else if (shown) hint.textContent = NOTES_HINT;
}

// Gehört der Eintrag als Notiz zur gezeigten Kategorie? (wie groupBlocks)
function isNoteOfShown(entry: { category?: string; blockType?: string }) {
  const category = (entry.category ?? '').trim() || 'Ohne Kategorie';
  return entry.blockType !== 'title' && nameKey(category) === nameKey(shown!.name);
}

async function deleteNoteBlock(text: string) {
  const question = `Baustein „${text}“ löschen? Er steht dann nicht mehr zur Auswahl. Notizen, in denen er schon steht, bleiben, wie sie sind.`;
  if (!confirm(question)) return;
  const entries = (await store.listMaster('textblock')).filter((entry) => entry.name === text && isNoteOfShown(entry));
  for (const entry of entries) await store.deleteMaster(entry.uid);
  await refreshShown();
  setStatus(`Baustein „${text}“ gelöscht.`);
}

// Nach Änderungen an den Bausteinen: neu laden und dieselbe Kategorie weiter zeigen
async function refreshShown() {
  const name = shown!.name;
  await loadBlockGroups();
  const group = groups.find((g) => nameKey(g.name) === nameKey(name));
  if (!group) {
    showCategories();
    return;
  }
  shown = group;
  renderChips();
}

// ---------- Eigene Notiz ----------

function ownText() {
  return ownInput.value.replace(/\s+/g, ' ').trim();
}

function updateOwnButtons() {
  const text = ownText();
  ownAddBtn.disabled = !text;
  ownSaveBtn.disabled = !text || shown?.notes.some((note) => nameKey(note) === nameKey(text)) !== false;
}

function insertOwn() {
  const text = ownText();
  if (!text) return;
  if (hasNote(target.notes, text)) setStatus('Diese Notiz steht schon da.');
  else apply({ notes: addNote(target.notes, text) });
  ownInput.value = '';
  updateOwnButtons();
  renderChips();
}

async function saveOwn() {
  const text = ownText();
  if (!text || !shown) return;
  try {
    await store.addMaster('textblock', text, { category: shown.name, blockType: 'note' });
    if (!hasNote(target.notes, text)) apply({ notes: addNote(target.notes, text) });
    ownInput.value = '';
    await refreshShown();
    updateOwnButtons();
    setStatus(`„${text}“ ist jetzt ein Baustein unter „${shown.name}“.`);
  } catch (err) {
    console.error(err);
    setStatus('Der Baustein ließ sich nicht speichern. Ist der Speicher voll?');
  }
}

ownInput.addEventListener('input', updateOwnButtons);
ownInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    insertOwn();
  }
});
ownAddBtn.addEventListener('click', insertOwn);
ownSaveBtn.addEventListener('click', () => void saveOwn());
notesEditBtn.addEventListener('click', () => {
  setEditingNotes(!editingNotes);
  renderChips();
});

function close() {
  // Angefangene eigene Notiz nicht verlieren: wie "Einfügen"
  if (!dialog.hidden && ownText()) insertOwn();
  dialog.hidden = true;
}

backBtn.addEventListener('click', showCategories);
companyBtn.addEventListener('click', () => {
  openChoiceDialog('company', target.company, ({ name }) => {
    if (dialog.hidden || name === target.company) return;
    apply({ company: name });
    renderChips();
  }).catch((err) => console.error(err));
});
document.getElementById('text-blocks-close')!.addEventListener('click', close);
closeOnOutsideTap(dialog, close);
