// =============================================================
// Fenster "Begehungen": Liste der Begehungen, eine Begehung mit ihren Teilnehmern bearbeiten
// =============================================================
//
// Erreichbar über das "…"-Menü im Projekt und über "Bericht erstellen". Nichts davon ist Pflicht,
// eine Begehung entsteht nur über "Neue Begehung". Alles wird sofort gespeichert.
// Damit es auf der Baustelle schnell geht, übernimmt eine neue Begehung das heutige Datum und die
// Teilnehmer der letzten Begehung. "Neue Begehung" legt immer eine neue an (bis 4.56 öffnete es die von
// heute, falls es eine gab: Wer ältere Begehungen nachtrug, überschrieb so die vorige).
// Aufbau (seit 4.59): Liste mit Datumskachel je Begehung; in der Begehung jeder Teilnehmer als Zeile
// mit Kürzel, Name und Firma. "Teilnehmer hinzufügen" öffnet die Personenauswahl (choice-dialog.ts,
// mit Suche und neuer Person samt Firma). Der Stift macht aus der Zeile zwei Felder zum Ändern; dort
// schlägt die App beim Tippen Namen und Firmen aus allen Begehungen vor und ergänzt zu einem bekannten
// Namen die Firma.

import { openChoiceDialog } from './choice-dialog.ts';
import * as store from './db.ts';
import { formatDate, todayIso } from './defects.ts';
import { cleanParticipants, sortInspections } from './inspections.ts';
import { nameKey } from './master-entries.ts';
import { activeProfileName } from './profiles.ts';
import { setStatus } from './status.ts';
import type { Inspection, Participant, Project } from './types.ts';
import { closeOnOutsideTap } from './outside-tap.ts';

const dialog = document.getElementById('inspections-dialog') as HTMLElement;
const listView = document.getElementById('inspections-list-view') as HTMLElement;
const editView = document.getElementById('inspection-edit-view') as HTMLElement;
const box = dialog.querySelector('.dialog-box') as HTMLElement;
const list = document.getElementById('inspection-list') as HTMLElement;
const message = document.getElementById('inspections-message') as HTMLElement;
const dateInput = document.getElementById('inspection-date') as HTMLInputElement;
const dateHint = document.getElementById('inspection-date-hint') as HTMLElement;
const participantList = document.getElementById('participant-list') as HTMLElement;
const participantCount = document.getElementById('participant-count') as HTMLElement;
const nameSuggestions = document.getElementById('participant-names') as HTMLDataListElement;
const orgSuggestions = document.getElementById('participant-orgs') as HTMLDataListElement;

let current: {
  project: Project;
  inspections: Inspection[];
  editing: Inspection | null;
  onClose: (inspections: Inspection[]) => void;
} | null = null;

// Name -> Amt/Büro/Firma, aus allen Projekten. Gilt der Name mehrfach, zählt die jüngste Begehung.
let knownOrgs = new Map<string, string>();

// Feste Symbole (kein Text von außen)
const PEOPLE_ICON =
  '<svg class="i sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20a6 6 0 0 1 12 0M16 4.500a3.500 3.500 0 0 1 0 6.500M21 20a6 6 0 0 0-3.500-5.500" /></svg>';
const CHEVRON_ICON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>';
const PENCIL_ICON =
  '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4ZM13.500 6.500l4 4" /></svg>';
const REMOVE_ICON =
  '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12h8" /></svg>';
const PICK_ICON =
  '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20a6 6 0 0 1 12 0M17 8h4M17 12h4M17 16h3" /></svg>';
const CHECK_ICON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>';

export async function openInspectionsDialog(
  project: Project,
  onClose: (inspections: Inspection[]) => void = () => {}
): Promise<void> {
  const settings = await store.getReportSettings(project.id);
  current = { project, inspections: sortInspections([...(settings?.inspections ?? [])]), editing: null, onClose };
  await loadSuggestions();
  message.textContent = '';
  showList();
  dialog.hidden = false;
}

// Vorschläge beim Tippen: Personen und Firmen aus den Listen (Stammdaten) und aus allen Begehungen
async function loadSuggestions() {
  const all = [...(await store.getAllReportSettings()).values()].flatMap((s) => s.inspections ?? []);
  const [persons, companies] = await Promise.all([store.listMaster('person'), store.companyNames()]);
  knownOrgs = new Map();
  for (const person of persons) {
    const org = person.companyUid ? companies.get(person.companyUid) : '';
    if (org) knownOrgs.set(person.name, org);
  }
  for (const inspection of sortInspections(all)) {
    for (const { name, org } of inspection.participants) if (name && org) knownOrgs.set(name, org);
  }
  for (const person of persons) if (!knownOrgs.has(person.name)) knownOrgs.set(person.name, '');
  const orgs = new Set([
    ...companies.values(),
    ...all.flatMap((inspection) => inspection.participants.map((p) => p.org)).filter(Boolean),
  ]);
  nameSuggestions.replaceChildren(...[...knownOrgs.keys()].sort(byName).map((name) => option(name)));
  orgSuggestions.replaceChildren(...[...orgs].sort(byName).map((org) => option(org)));
}

function option(value: string) {
  const element = document.createElement('option');
  element.value = value;
  return element;
}

function byName(a: string, b: string) {
  return a.localeCompare(b, 'de');
}

function save() {
  const { project, inspections } = current!;
  store.saveInspections(project.id, inspections).catch((err) => {
    console.error(err);
    message.textContent = 'Die Begehungen konnten nicht gespeichert werden. Ist der Speicher voll?';
  });
}

// ---------- Liste ----------

function showList() {
  const { inspections } = current!;
  // Neueste oben, im Bericht ist es umgekehrt
  const items: HTMLElement[] = [...inspections].reverse().map((inspection) => {
    const item = document.createElement('button');
    item.className = 'inspection-item';
    const count = inspection.participants.length;
    const text = document.createElement('span');
    text.className = 'inspection-text';
    const title = document.createElement('strong');
    title.innerHTML = PEOPLE_ICON;
    title.append(`${count} Teilnehmer`);
    const names = document.createElement('span');
    names.className = 'inspection-names';
    names.textContent = inspection.participants.map((p) => p.name || p.org).join(', ') || 'Noch niemand eingetragen';
    text.append(title, names);
    const arrow = document.createElement('span');
    arrow.className = 'inspection-arrow';
    arrow.innerHTML = CHEVRON_ICON;
    item.append(dateTile(inspection.date), text, arrow);
    item.setAttribute('aria-label', `Begehung vom ${formatDate(inspection.date)}, ${count} Teilnehmer`);
    item.addEventListener('click', () => showInspection(inspection));
    return item;
  });
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'list-empty';
    empty.textContent = 'Noch keine Begehung. „Neue Begehung“ legt eine mit dem heutigen Datum an.';
    items.push(empty);
  }
  list.replaceChildren(...items);
  editView.hidden = true;
  listView.hidden = false;
  box.scrollTop = 0;
}

// Kachel mit Monat und Tag, darunter das Jahr, wenn es nicht das laufende ist
function dateTile(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  const tile = document.createElement('span');
  tile.className = 'inspection-date';
  tile.setAttribute('aria-hidden', 'true');
  const monthName = new Date(year, month - 1, day).toLocaleDateString('de-DE', { month: 'short' }).replace('.', '');
  const parts: [string, string][] = [
    ['inspection-month', monthName.toLocaleUpperCase('de-DE')],
    ['inspection-day', String(day)],
  ];
  if (year !== new Date().getFullYear()) parts.push(['inspection-year', String(year)]);
  for (const [className, text] of parts) {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    tile.append(span);
  }
  return tile;
}

// Immer eine neue Begehung mit dem heutigen Datum. Gibt es für den Tag schon eine, weist der Hinweis
// unter dem Datum darauf hin (beim Nachtragen wird das Datum ohnehin geändert).
function newInspection() {
  const { inspections } = current!;
  const today = todayIso();
  // Die Teilnehmer der letzten Begehung, dazu ganz oben der Name des gewählten Profils (wer die App
  // gerade bedient), falls er noch fehlt. Seine Firma kommt aus der Personenliste. Wieder entfernbar.
  const last = inspections.at(-1);
  const profile = activeProfileName();
  const participants: Participant[] = last ? last.participants.map((p) => ({ ...p })) : [];
  if (profile && !participants.some((p) => nameKey(p.name) === nameKey(profile))) {
    participants.unshift({ name: profile, org: knownOrgs.get(profile) ?? '' });
  }
  const inspection: Inspection = { date: today, participants };
  inspections.push(inspection);
  sortInspections(inspections);
  save();
  showInspection(inspection);
}

function closeDialog() {
  const { inspections, onClose } = current!;
  dialog.hidden = true;
  current = null;
  onClose(inspections);
}

// ---------- Eine Begehung ----------

function showInspection(inspection: Inspection) {
  current!.editing = inspection;
  dateInput.value = inspection.date;
  showDateHint();
  renderParticipants();
  listView.hidden = true;
  editView.hidden = false;
  box.scrollTop = 0;
}

function renderParticipants(editAt = -1) {
  const inspection = current!.editing!;
  const rows: HTMLElement[] = inspection.participants.map((participant, index) =>
    index === editAt ? participantForm(inspection, participant) : participantRow(inspection, participant)
  );
  if (!rows.length) {
    const empty = document.createElement('p');
    empty.className = 'list-empty';
    empty.textContent = 'Noch niemand eingetragen.';
    rows.push(empty);
  }
  participantList.replaceChildren(...rows);
  participantCount.textContent = String(inspection.participants.length);
}

// Kürzel aus den Anfangsbuchstaben (erstes und letztes Wort), ohne Namen aus der Firma
function initials(participant: Participant) {
  const words = (participant.name || participant.org).split(/[\s-]+/).filter((word) => /\p{L}/u.test(word));
  if (!words.length) return '?';
  const first = words[0].match(/\p{L}/u)![0];
  const last = words.length > 1 ? words[words.length - 1].match(/\p{L}/u)![0] : '';
  return (first + last).toLocaleUpperCase('de-DE');
}

// Gleicher Name, gleiche Farbe: so erkennt man Leute über die Begehungen hinweg wieder
const TONES = ['tone-blue', 'tone-sage', 'tone-lilac', 'tone-peach', 'tone-olive'];
function toneOf(participant: Participant) {
  const key = nameKey(participant.name || participant.org);
  let sum = 0;
  for (const char of key) sum = (sum * 31 + char.charCodeAt(0)) % 997;
  return TONES[sum % TONES.length];
}

function participantRow(inspection: Inspection, participant: Participant) {
  const row = document.createElement('div');
  row.className = 'participant-row';
  const avatar = document.createElement('span');
  avatar.className = `participant-avatar ${toneOf(participant)}`;
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = initials(participant);
  // Name und Firma: Antippen ändert, wie der Stift
  const text = document.createElement('button');
  text.className = 'participant-text';
  const name = document.createElement('strong');
  name.textContent = participant.name || participant.org;
  const org = document.createElement('span');
  org.textContent = participant.name ? participant.org : '';
  text.append(name, org);
  const edit = iconButton(PENCIL_ICON, `${participant.name || participant.org} ändern`, 'participant-edit');
  const remove = iconButton(REMOVE_ICON, `${participant.name || participant.org} entfernen`, 'participant-remove');
  const startEdit = () => renderParticipants(inspection.participants.indexOf(participant));
  text.addEventListener('click', startEdit);
  edit.addEventListener('click', startEdit);
  remove.addEventListener('click', () => {
    inspection.participants.splice(inspection.participants.indexOf(participant), 1);
    save();
    renderParticipants();
  });
  row.append(avatar, text, edit, remove);
  return row;
}

function iconButton(icon: string, label: string, className: string) {
  const btn = document.createElement('button');
  btn.className = `btn icon soft ${className}`;
  btn.innerHTML = icon;
  btn.title = label;
  btn.setAttribute('aria-label', label);
  return btn;
}

// Zeile zum Ändern: Name und Firma als Felder, dazu "Aus der Liste" und "Fertig" (Haken).
// Gespeichert wird bei jedem Tastendruck, der Haken zeigt die Zeile wieder normal.
function participantForm(inspection: Inspection, participant: Participant) {
  const row = document.createElement('div');
  row.className = 'participant-row editing';
  const name = field(participant.name, 'participant-names', 'Name');
  const org = field(participant.org, 'participant-orgs', 'Amt / Büro / Firma');
  name.addEventListener('input', () => {
    participant.name = name.value;
    save();
  });
  // Bekannter Name (ausgewählt oder fertig getippt): Firma ergänzen, wenn sie noch fehlt
  name.addEventListener('change', () => {
    const known = knownOrgs.get(name.value.trim());
    if (known && !org.value.trim()) {
      org.value = participant.org = known;
      save();
    }
  });
  org.addEventListener('input', () => {
    participant.org = org.value;
    save();
  });
  const pick = iconButton(PICK_ICON, 'Person aus der Liste wählen', 'participant-pick');
  pick.addEventListener('click', () => {
    openChoiceDialog('person', name.value.trim(), (picked) => {
      if (current?.editing !== inspection) return;
      name.value = participant.name = picked.name;
      if (picked.company || !picked.name) org.value = participant.org = picked.company;
      save();
    }).catch(showListError);
  });
  const done = iconButton(CHECK_ICON, 'Fertig mit dieser Person', 'participant-done');
  const finish = () => {
    // Ohne Name und Firma fällt die Zeile weg
    if (!participant.name.trim() && !participant.org.trim()) {
      inspection.participants.splice(inspection.participants.indexOf(participant), 1);
      save();
    }
    renderParticipants();
  };
  done.addEventListener('click', finish);
  for (const input of [name, org]) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finish();
    });
  }
  const fields = document.createElement('div');
  fields.className = 'participant-fields';
  fields.append(name, org);
  row.append(fields, pick, done);
  queueMicrotask(() => (participant.name ? org : name).focus());
  return row;
}

function field(value: string, suggestions: string, label: string) {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'in';
  input.value = value;
  input.maxLength = 80;
  input.autocomplete = 'off';
  input.setAttribute('list', suggestions);
  input.setAttribute('aria-label', label);
  input.placeholder = label;
  return input;
}

function showListError(err: unknown) {
  console.error(err);
  message.textContent = 'Die Personenliste konnte nicht geladen werden.';
  setStatus('Die Personenliste konnte nicht geladen werden.');
}

// "Teilnehmer hinzufügen": aus der Personenliste wählen oder dort neu anlegen (mit Firma)
function addParticipant() {
  const inspection = current!.editing!;
  openChoiceDialog('person', '', (picked) => {
    if (current?.editing !== inspection || !picked.name) return;
    const same = inspection.participants.some(
      (p) => nameKey(p.name) === nameKey(picked.name) && nameKey(p.org) === nameKey(picked.company)
    );
    if (same) {
      setStatus(`${picked.name} ist schon eingetragen.`);
      return;
    }
    inspection.participants.push({ name: picked.name, org: picked.company });
    save();
    renderParticipants();
  }).catch(showListError);
}

// Neue Teilnehmer kommen in die Personenliste, damit sie beim nächsten Mal zur Auswahl stehen.
// Gibt es den Namen schon ohne Firma, bekommt er die Firma dazu, statt doppelt angelegt zu werden.
async function rememberPeople(participants: Participant[]) {
  const [persons, companies] = await Promise.all([store.listMaster('person'), store.companyNames()]);
  let added = 0;
  for (const { name, org } of participants) {
    if (!name.trim()) continue;
    const sameName = persons.filter((p) => nameKey(p.name) === nameKey(name));
    const companyOf = (uid?: string) => nameKey(uid ? (companies.get(uid) ?? '') : '');
    if (sameName.some((p) => companyOf(p.companyUid) === nameKey(org))) continue;
    const withoutCompany = sameName.find((p) => !p.companyUid);
    if (withoutCompany && org.trim()) {
      const company = await store.addMaster('company', org.trim());
      await store.updateMaster(withoutCompany.uid, { companyUid: company.uid });
      continue;
    }
    persons.push(await store.addPerson(name.trim(), org));
    added++;
  }
  if (added) setStatus(`${added === 1 ? 'Eine neue Person' : `${added} neue Personen`} in die Liste übernommen.`);
}

// Zurück zur Liste: leere Zeilen fallen weg, die Reihenfolge folgt dem Datum
function finishInspection() {
  const { editing, inspections } = current!;
  editing!.participants = cleanParticipants(editing!.participants);
  sortInspections(inspections);
  current!.editing = null;
  save();
  rememberPeople(editing!.participants)
    .then(() => loadSuggestions())
    .catch(console.error);
  showList();
}

dateInput.addEventListener('change', () => {
  const editing = current!.editing!;
  // Ohne Datum geht es nicht, dann bleibt das bisherige
  if (!dateInput.value) {
    dateInput.value = editing.date;
    return;
  }
  editing.date = dateInput.value;
  showDateHint();
  save();
});

// Zwei Begehungen am selben Tag sind erlaubt, aber meist ein Versehen
function showDateHint() {
  const { editing, inspections } = current!;
  dateHint.hidden = !inspections.some((other) => other !== editing && other.date === editing!.date);
}

document.getElementById('participant-add')!.addEventListener('click', addParticipant);

document.getElementById('inspection-delete')!.addEventListener('click', () => {
  const { editing, inspections } = current!;
  if (!confirm(`Begehung vom ${formatDate(editing!.date)} löschen?`)) return;
  inspections.splice(inspections.indexOf(editing!), 1);
  current!.editing = null;
  save();
  showList();
});

document.getElementById('inspection-done')!.addEventListener('click', finishInspection);
document.getElementById('inspection-back')!.addEventListener('click', finishInspection);
document.getElementById('inspection-new')!.addEventListener('click', newInspection);
document.getElementById('inspections-close')!.addEventListener('click', closeDialog);
// Daneben tippen schließt das ganze Fenster, eine offene Begehung wird vorher wie mit "Fertig" abgeschlossen
closeOnOutsideTap(dialog, () => {
  if (current?.editing) finishInspection();
  closeDialog();
});
