// ============================================================================
// Oberstufen-Cockpit – .ics Export / Import
// Reine Logik, keine UI-Abhängigkeit.
// VALARM mit Erinnerungen, stabile UIDs für Duplikatvermeidung.
// ============================================================================

import { KalenderTermin } from '../models';

/**
 * Escaped einen String für .ics (Komma, Semikolon, Zeilenumbruch).
 */
export function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Formatiert ein Datum als .ics UTC-Zeitstempel (YYYYMMDDTHHMMSSZ).
 * Bei ganztägigen Terminen: YYYYMMDD (ohne Uhrzeit, VALUE=DATE).
 */
function icsDatum(dateISO: string, ganztags: boolean): string {
  const d = new Date(dateISO);
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (ganztags) {
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }
  const utc = new Date(dateISO);
  return `${utc.getUTCFullYear()}${pad(utc.getUTCMonth() + 1)}${pad(utc.getUTCDate())}T${pad(utc.getUTCHours())}${pad(utc.getUTCMinutes())}${pad(utc.getUTCSeconds())}Z`;
}

/**
 * Generiert eine VALARM-Komponente für Erinnerungen.
 * Standard: 7 Tage und 1 Tag vorher (einstellbar).
 */
function icsAlarm(erinnerungTage: number[]): string {
  if (!erinnerungTage || erinnerungTage.length === 0) return '';
  const alarms = erinnerungTage
    .filter((t) => t > 0)
    .map((t) => {
      // TRIGGER:-P7D für 7 Tage vorher
      return `BEGIN:VALARM\nTRIGGER:-P${t}D\nACTION:DISPLAY\nDESCRIPTION:Erinnerung\nEND:VALARM`;
    });
  return alarms.join('\n');
}

/**
 * Exportiert einen einzelnen Kalendertermin als .ics-String.
 */
export function terminZuIcs(termin: KalenderTermin, erinnerungTage: number[] = [7, 1]): string {
  const start = icsDatum(termin.start, termin.ganztags);
  const ende = icsDatum(termin.ende, termin.ganztags);
  const startProp = termin.ganztags ? 'DTSTART;VALUE=DATE:' : 'DTSTART:';
  const endeProp = termin.ganztags ? 'DTEND;VALUE=DATE:' : 'DTEND:';

  const uid = termin.icsUid || `oberstufen-${termin.id}@cockpit.local`;
  const stamp = icsDatum(new Date().toISOString().split('T')[0], false);
  const beschreibung = icsEscape(termin.beschreibung || '');
  const titel = icsEscape(termin.titel);
  const farbe = termin.farbe || '#00d4ff';

  const alarm = icsAlarm(erinnerungTage);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Oberstufen-Cockpit//Kalender//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `${startProp}${start}`,
    `${endeProp}${ende}`,
    `SUMMARY:${titel}`,
    `DESCRIPTION:${beschreibung}`,
    `X-OBERSTUFEN-TYP:${termin.typ}`,
    termin.fachId ? `X-OBERSTUFEN-FACH:${termin.fachId}` : '',
    `COLOR:${farbe}`,
    alarm,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n') + '\r\n';
}

/**
 * Exportiert alle Kalendertermine als eine .ics-Datei (gesamt).
 */
export function alleTermineZuIcs(
  termine: KalenderTermin[],
  erinnerungTage: number[] = [7, 1]
): string {
  const events = termine.map((t) => {
    const start = icsDatum(t.start, t.ganztags);
    const ende = icsDatum(t.ende, t.ganztags);
    const startProp = t.ganztags ? 'DTSTART;VALUE=DATE:' : 'DTSTART:';
    const endeProp = t.ganztags ? 'DTEND;VALUE=DATE:' : 'DTEND:';
    const uid = t.icsUid || `oberstufen-${t.id}@cockpit.local`;
    const stamp = icsDatum(new Date().toISOString().split('T')[0], false);
    const beschreibung = icsEscape(t.beschreibung || '');
    const titel = icsEscape(t.titel);
    const farbe = t.farbe || '#00d4ff';
    const alarm = icsAlarm(erinnerungTage);

    return [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `${startProp}${start}`,
      `${endeProp}${ende}`,
      `SUMMARY:${titel}`,
      `DESCRIPTION:${beschreibung}`,
      `X-OBERSTUFEN-TYP:${t.typ}`,
      t.fachId ? `X-OBERSTUFEN-FACH:${t.fachId}` : '',
      `COLOR:${farbe}`,
      alarm,
      'END:VEVENT',
    ].filter(Boolean).join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Oberstufen-Cockpit//Kalender//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n') + '\r\n';
}

/**
 * Parst eine .ics-Datei und extrahiert VEVENT-Komponenten als KalenderTermin-ähnliche Objekte.
 * Einfache Zeilen-Parser (ohne externe Bibliothek).
 */
export interface IcsEvent {
  uid: string;
  titel: string;
  beschreibung?: string;
  start: string; // ISO-8601
  ende: string;
  ganztags: boolean;
  typ: 'klausur' | 'abgabe' | 'referat' | 'privat' | 'ferien' | 'feiertag';
  fachId?: string;
  farbe?: string;
}

/**
 * Parst .ics-Inhalt und gibt ein Array von IcsEvent zurück.
 */
export function icsZuTerminen(icsInhalt: string): IcsEvent[] {
  const zeilen = icsInhalt.split(/\r\n|\n/);
  const ereignisse: IcsEvent[] = [];

  let inEvent = false;
  let aktuell: Partial<IcsEvent> & { rawStart?: string; rawEnde?: string; isDate?: boolean } = {};

  const zeileHinzufuegen = (zeile: string) => {
    if (zeile.startsWith('BEGIN:VEVENT')) {
      inEvent = true;
      aktuell = {};
      return;
    }
    if (zeile.startsWith('END:VEVENT')) {
      if (aktuell.uid && aktuell.titel) {
        ereignisse.push(normalisiereEvent(aktuell));
      }
      inEvent = false;
      aktuell = {};
      return;
    }
    if (!inEvent) return;

    // Zeile könnte gefaltet sein (Fortsetzung mit Leerzeichen am Anfang) – hier einfach ignorieren
    const [name, ...wertTeile] = zeile.split(':');
    if (!name || wertTeile.length === 0) return;
    const wert = wertTeile.join(':');

    const propName = name.split(';')[0]; // Parameter ignorieren (VALUE=DATE etc.)
    const istDate = name.includes('VALUE=DATE');

    switch (propName) {
      case 'UID':
        aktuell.uid = wert;
        break;
      case 'SUMMARY':
        aktuell.titel = icsUnescape(wert);
        break;
      case 'DESCRIPTION':
        aktuell.beschreibung = icsUnescape(wert);
        break;
      case 'DTSTART':
        aktuell.rawStart = wert;
        aktuell.isDate = istDate;
        break;
      case 'DTEND':
        aktuell.rawEnde = wert;
        break;
      case 'X-OBERSTUFEN-TYP':
        aktuell.typ = (wert as any) || 'privat';
        break;
      case 'X-OBERSTUFEN-FACH':
        aktuell.fachId = wert;
        break;
      case 'COLOR':
        aktuell.farbe = wert;
        break;
    }
  };

  for (const zeile of zeilen) {
    zeileHinzufuegen(zeile);
  }

  return ereignisse;
}

export function icsUnescape(text: string): string {
  return text.replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function normalisiereEvent(
  e: Partial<IcsEvent> & { rawStart?: string; rawEnde?: string; isDate?: boolean }
): IcsEvent {
  // DTSTART parsen: entweder YYYYMMDD (ganztags) oder YYYYMMDDTHHMMSSZ
  let startISO: string;
  let endeISO: string;
  let ganztags = false;

  if (e.rawStart) {
    if (e.rawStart.length === 8) {
      // YYYYMMDD
      ganztags = true;
      startISO = `${e.rawStart.substring(0, 4)}-${e.rawStart.substring(4, 6)}-${e.rawStart.substring(6, 8)}`;
    } else {
      // YYYYMMDDTHHMMSSZ
      const d = new Date(
        `${e.rawStart.substring(0, 4)}-${e.rawStart.substring(4, 6)}-${e.rawStart.substring(6, 8)}T${e.rawStart.substring(9, 11)}:${e.rawStart.substring(11, 13)}:${e.rawStart.substring(13, 15)}Z`
      );
      startISO = d.toISOString();
    }
  } else {
    startISO = new Date().toISOString();
  }

  if (e.rawEnde) {
    if (e.rawEnde.length === 8) {
      endeISO = `${e.rawEnde.substring(0, 4)}-${e.rawEnde.substring(4, 6)}-${e.rawEnde.substring(6, 8)}`;
    } else {
      const d = new Date(
        `${e.rawEnde.substring(0, 4)}-${e.rawEnde.substring(4, 6)}-${e.rawEnde.substring(6, 8)}T${e.rawEnde.substring(9, 11)}:${e.rawEnde.substring(11, 13)}:${e.rawEnde.substring(13, 15)}Z`
      );
      endeISO = d.toISOString();
    }
  } else {
    endeISO = startISO;
  }

  return {
    uid: e.uid || '',
    titel: e.titel || '',
    beschreibung: e.beschreibung,
    start: startISO,
    ende: endeISO,
    ganztags,
    typ: (e.typ as any) || 'privat',
    fachId: e.fachId,
    farbe: e.farbe,
  };
}

/**
 * Prüft, ob ein String ein gültiger .ics-Inhalt ist (enthält BEGIN:VCALENDAR).
 */
export function istGultigerICS(inhalt: string): boolean {
  return inhalt.includes('BEGIN:VCALENDAR') && inhalt.includes('END:VCALENDAR');
}
