// Zentrale Datenmodelle für Oberstufen-Cockpit
// Alle Entitäten tragen eine stabile id und updatedAt (ISO-8601)

export type SubjectType = 'grundkurs' | 'erweitert' | 'leistungsfach' | 'w_seminar' | 'p_seminar';
export type SubjectFlag = 'deutsch' | 'mathematik' | 'abiturfach' | 'schriftlich' | 'muendlich_kolloquium';

export interface Subject {
  id: string;
  updatedAt: string;
  name: string;
  kurzName: string;
  farbe: string; // hex #RRGGBB
  lehrkraft: string;
  raum: string;
  art: SubjectType;
  flags: SubjectFlag[];
  archiviert: boolean;
  sortIndex: number;
}

export interface StundenBlock {
  id: string;
  updatedAt: string;
  wochentag: number; // 1=Mo … 5=Fr
  stunde: number;    // 1…n
  fachId: string | null; // null = Freistunde
  raum?: string;
}

export interface StundenZeit {
  id: string;
  updatedAt: string;
  stunde: number;
  beginn: string; // "HH:MM"
  ende: string;   // "HH:MM"
  pauseDanachMinuten: number;
}

export interface KalenderTermin {
  id: string;
  updatedAt: string;
  titel: string;
  beschreibung?: string;
  typ: 'klausur' | 'abgabe' | 'referat' | 'privat' | 'ferien' | 'feiertag';
  fachId?: string;
  start: string; // ISO-8601
  ende: string;  // ISO-8601
  ganztags: boolean;
  farbe?: string;
  icsUid?: string; // stabile UID für .ics Export/Import
  erinnerungTage: number[]; // z. B. [7, 1]
}

export interface Aufgabe {
  id: string;
  updatedAt: string;
  titel: string;
  beschreibung?: string;
  fachId: string;
  typ: 'hausaufgabe' | 'abgabe';
  faelligAm: string; // ISO-Date YYYY-MM-DD
  prioritaet: 'niedrig' | 'mittel' | 'hoch';
  status: 'offen' | 'erledigt';
}

export interface LernThema {
  id: string;
  name: string;
  ampel: 'unsicher' | 'geht_so' | 'sitzt';
  lernzeitMinuten: number; // manuell erfasste Zeit
}

export interface LernTracker {
  id: string;
  updatedAt: string;
  terminId: string; // Verweis auf KalenderTermin (Klausur/Abgabe)
  thema: LernThema[];
  zeitstaempel: LernZeitstempel[]; // { start, ende, themaId }
  gesamtLernzeitMinuten: number;
}

export interface LernZeitstempel {
  id: string;
  themaId: string;
  start: string; // ISO-8601
  ende: string | null; // null = läuft noch
}

export interface TagebuchEintrag {
  id: string; // YYYY-MM-DD + fachId
  datum: string; // YYYY-MM-DD
  fachId: string;
  text: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  updatedAt: string;
  fachId: string;
  halbjahr: string; // z.B. "12/1", "13/2"
  typ: 'schulaufgabe' | 'klein';
  unterTyp: 'mundlich' | 'schriftlich' | 'praktisch'; // nur bei typ 'klein'
  punkte: number; // 0-15
  gewichtung: number; // Standard 1
  datum: string; // YYYY-MM-DD
  istVorlaeufig: boolean;
  hjlOverride: number | null; // manuelle Überschreibung der HJL
}

export interface HJLBerechnung {
  fachId: string;
  halbjahr: string;
  schulaufgabe: number | null;
  kleinesDurchschnitt: number | null;
  hjl: number | null; // null = vorläufig
  vorlaufig: boolean;
  override: number | null;
  warningNull: boolean;
}

export interface AppMeta {
  schemaVersion: number;
  schuljahr: string; // z.B. "2027/28"
  aktuellesHalbjahr: string;
  icsErinnerungTage: number[];
  effekteReduziert: boolean;
  farbePrimar: string;
  farbeAkzent: string;
}

export interface SyncConflict {
  dateiPfad: string;
  grund: string;
  erkanntAm: string;
}
