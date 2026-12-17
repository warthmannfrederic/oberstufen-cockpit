// ============================================================================
// Oberstufen-Cockpit – GSO-Berechnungsmodul
// Reine Logik, KEINE UI-Abhängigkeit. Getestet.
// Alle Regeln basieren auf der GSO Bayern (Qualifikationsphase G9).
// ============================================================================

/** Notenpunkte sind immer 0–15. */
export type Punkte = number;

/** Halbjahr-Bezeichner, z. B. "12/1", "12/2", "13/1", "13/2". */
export type Halbjahr = string;

export type KursArt = 'grundkurs' | 'erweitert' | 'leistungsfach' | 'w_seminar' | 'p_seminar';

/**
 * Ergebnis der Halbjahresleistungs-Berechnung.
 */
export interface HJLErgebnis {
  fachId: string;
  fachName: string;
  halbjahr: Halbjahr;
  kursArt: KursArt;

  /** Schulaufgabe (groß), null wenn noch nicht erfasst. */
  schulaufgabe: Punkte | null;

  /** Durchschnitt der kleinen Leistungsnachweise, null wenn keine vorhanden. */
  kleinesDurchschnitt: Punkte | null;

  /** Berechnete HJL (0–15), null wenn vorläufig. */
  hjl: Punkte | null;

  /** true = noch nicht alle Bestandteile erfasst → vorläufig. */
  vorlaufig: boolean;

  /** Manuelle Überschreibung der HJL (0–15 oder null). */
  override: Punkte | null;

  /** Finale HJL nach Berücksichtigung von override. */
  finaleHjl: Punkte | null;

  /** true wenn finale HJL === 0 → deutlich warnen. */
  warningNull: boolean;

  /** Begründung für die Vorläufigkeit oder Berechnung. */
  bemerkung: string;
}

/**
 * Prüft, ob ein Fach in einem bestimmten Halbjahr nach Grundkurs-Regel
 * (nur Ø kleine) berechnet wird, oder nach LK/SA-Regel ((SA + Ø kleine) / 2).
 *
 * Regeln (gemäß Aufzug):
 * - 12/1 bis 13/1: (Schulaufgabe + Ø kleine) / 2 für alle Fächer
 * - 13/2: Deutsch, Mathematik, Leistungskurs: (SA + Ø kleine) / 2
 *           Fächer auf grundlegendem Niveau: nur Ø kleine
 *           W-Seminar in 12/1 und 12/2: nur Ø kleine
 */
function verwendetNurKleinenDurchschnitt(
  halbjahr: Halbjahr,
  kursArt: KursArt,
  istDeutsch: boolean,
  istMathematik: boolean
): boolean {
  const hj = halbjahr;

  // W-Seminar in 12/1 und 12/2: nur Ø kleine
  if (kursArt === 'w_seminar' && (hj === '12/1' || hj === '12/2')) {
    return true;
  }

  // 13/2: Deutsch, Mathematik, Leistungskurs: (SA + Ø kleine) / 2 → nicht nur kleiner
  // (muss vor dem Grundkurs-Check stehen, denn Deutsch/Mathe können GK sein)
  if (hj === '13/2' && (istDeutsch || istMathematik || kursArt === 'leistungsfach')) {
    return false;
  }

  // 13/2: übrige grundlegende Niveau-Fächer: nur Ø kleine
  if (hj === '13/2' && kursArt === 'grundkurs') {
    return true;
  }

  // 12/1 bis 13/1: (SA + Ø kleine) / 2 → nicht nur kleiner
  if (hj === '12/1' || hj === '12/2' || hj === '13/1') {
    return false;
  }

  // Fallback: nur Ø kleine (sicherer Default für unbekannte Halbjahre)
  return true;
}

/**
 * Kaufmännische Rundung auf ganze Zahlen (0–15).
 * Ein Wert unter 1 wird nie auf 1 gerundet, sondern ergibt 0.
 * Zwischenwerte werden NICHT gerundet – erst das Endergebnis.
 */
function kaufmannischRunden(wert: number): number {
  if (wert < 1) return 0;
  return Math.round(wert);
}

/**
 * Berechnet den Durchschnitt einer Liste von Punktzahlen (0–15).
 * Gibt null zurück, wenn die Liste leer ist.
 */
function durchschnitt(punkte: Punkte[]): Punkte | null {
  if (punkte.length === 0) return null;
  const sum = punkte.reduce((a: number, b: number) => a + b, 0);
  return sum / punkte.length;
}

/**
 * Berechnet die Halbjahresleistung für ein Fach in einem Halbjahr.
 *
 * @param noten Alle Noten des Faches für dieses Halbjahr
 * @param halbjahr z. B. "12/1"
 * @param kursArt Kursart des Faches
 * @param istDeutsch true wenn Fach das Kennzeichen "Deutsch" trägt
 * @param istMathematik true wenn Fach das Kennzeichen "Mathematik" trägt
 * @param override Manuelle HJL-Überschreibung (optional)
 */
export function berechneHJL(
  noten: Array<{ punkte: Punkte; typ: 'schulaufgabe' | 'klein'; gewichtung: number }>,
  halbjahr: Halbjahr,
  kursArt: KursArt,
  istDeutsch: boolean,
  istMathematik: boolean,
  override: Punkte | null = null
): HJLErgebnis {
  const schulaufgaben = noten.filter((n) => n.typ === 'schulaufgabe');
  const kleinen = noten.filter((n) => n.typ === 'klein');

  const sa = schulaufgaben.length > 0 ? schulaufgaben[0].punkte : null;
  const kleinesDurchschnitt = durchschnitt(kleinen.map((n) => n.punkte));

  const nurKleiner = verwendetNurKleinenDurchschnitt(
    halbjahr,
    kursArt,
    istDeutsch,
    istMathematik
  );

  let hjl: Punkte | null = null;
  let vorlaufig = false;
  let bemerkung = '';

  // Fehlende Bestandteile → vorläufig
  if (!nurKleiner && sa === null) {
    vorlaufig = true;
    bemerkung = 'Warte auf Schulaufgabe';
  } else if (kleinen.length === 0) {
    vorlaufig = true;
    bemerkung = 'Warte auf kleine Leistungsnachweise';
  }

  if (!vorlaufig) {
    if (nurKleiner) {
      hjl = kaufmannischRunden(kleinesDurchschnitt!);
      bemerkung = 'Nur Ø kleine Leistungsnachweise';
    } else {
      const mittelwert = (sa! + kleinesDurchschnitt!) / 2;
      hjl = kaufmannischRunden(mittelwert);
      bemerkung = '(Schulaufgabe + Ø kleine) / 2';
    }
  }

  const finaleHjl = override !== null ? override : hjl;
  const warningNull = finaleHjl !== null && finaleHjl === 0;

  return {
    fachId: '',
    fachName: '',
    halbjahr,
    kursArt,
    schulaufgabe: sa,
    kleinesDurchschnitt,
    hjl,
    vorlaufig,
    override,
    finaleHjl,
    warningNull,
    bemerkung,
  };
}

/**
 * Schnitt über mehrere Halbjahre für ein Fach (ungerundet, 2 Nachkommastellen anzeigen).
 */
export function fachSchnitt(hjlWerte: (Punkte | null)[]): { wert: number | null; anzahl: number } {
  const gueltig = hjlWerte.filter((h) => h !== null);
  if (gueltig.length === 0) return { wert: null, anzahl: 0 };
  const sum = gueltig.reduce((a, b) => a + (b!), 0);
  return { wert: sum / gueltig.length, anzahl: gueltig.length };
}

/** Gesamtschnitt über alle Fächer und Halbjahre (ungerundet, 2 Nachkommastellen). */
export function gesamtSchnitt(proHjl: (Punkte | null)[]): { wert: number | null; anzahl: number } {
  return fachSchnitt(proHjl);
}

// ============================================================================
// Abitur-Prognose
// ============================================================================

/**
 * Block I: genau 40 HJL, je 0–15, maximal 600.
 * Seminararbeit zählt wie zwei HJL (0–30): (2 × schriftliche Arbeit + Prüfungsgespräch) × 2/3
 */
export interface BlockI {
  hjlListe: number[]; // die 40 eingebrachten HJL (0–15)
  seminararbeitSchriftlich: number | null; // 0–15
  seminararbeitPraesentation: number | null; // 0–15 (Prüfungsgespräch)
  punkte: number; // 0–600
  maxPunkte: number;
}

/**
 * Block II: 5 Prüfungen, jede vierfach, maximal 300.
 */
export interface BlockII {
  prufungen: number[]; // 5 Werte, je 0–15
  punkte: number; // 0–300 (jede Note vierfach)
  maxPunkte: number;
}

/**
 * Ergebnis der Abitur-Prognose.
 */
export interface AbiturPrognose {
  blockI: BlockI;
  blockII: BlockII;
  gesamtP: number; // Block I + Block II
  maxGesamt: number; // 900

  /** Zulassungsregeln erfüllt? */
  zulassung: {
    erfullt: boolean;
    verstoesse: string[];
  };

  /** Bestehensregeln erfüllt? */
  bestehen: {
    erfullt: boolean;
    verstoesse: string[];
  };

  /** Gesamtnote (Zehntel / 10), nur bei P ≥ 300. */
  note: number | null;

  /** Zehntel-Wert für Anzeige. */
  zehntel: number | null;
}

/**
 * Berechnet Block I Punkte aus 40 HJL + Seminararbeit.
 */
export function berechneBlockI(
  hjlListe: number[],
  seminararbeitSchriftlich: number | null,
  seminararbeitPraesentation: number | null
): BlockI {
  const hjlSumme = hjlListe.reduce((a, b) => a + b, 0);

  let seminarPunkte = 0;
  let seminarGueltig = false;
  if (seminararbeitSchriftlich !== null && seminararbeitPraesentation !== null) {
    // (2 × schriftliche Arbeit + Prüfungsgespräch) × 2/3
    seminarPunkte =
      ((2 * seminararbeitSchriftlich + seminararbeitPraesentation) * 2) / 3;
    seminarGueltig = true;
  }

  const punkte = hjlSumme + (seminarGueltig ? seminarPunkte : 0);

  return {
    hjlListe,
    seminararbeitSchriftlich,
    seminararbeitPraesentation,
    punkte: Math.round(punkte * 100) / 100, // 2 Nachkommastellen intern
    maxPunkte: 600,
  };
}

/**
 * Berechnet Block II Punkte aus 5 Prüfungen (jeweils vierfach).
 */
export function berechneBlockII(prufungen: number[]): BlockII {
  const genauFuenf = prufungen.slice(0, 5);
  const punkte = genauFuenf.reduce((a, b) => a + b * 4, 0);
  return {
    prufungen: genauFuenf,
    punkte,
    maxPunkte: 300,
  };
}

/**
 * Zehntel-Formel: Zehntel = max(10, floor((1020 − P) / 18)), nur für P ≥ 300.
 * Note = Zehntel / 10.
 */
export function berechneGesamtnote(gesamtP: number): { zehntel: number | null; note: number | null } {
  if (gesamtP < 300) return { zehntel: null, note: null };

  const zehntel = Math.max(10, Math.floor((1020 - gesamtP) / 18));
  return { zehntel, note: zehntel / 10 };
}

/**
 * Vollständige Abitur-Prognose mit Zulassungs- und Bestehensprüfung.
 *
 * Zulassung:
 *  - Block I ≥ 200
 *  - ≥ 32 eingebrachte HJL mit ≥ 5 Punkten
 *  - keine eingebrachte HJL mit 0 Punkten
 *  - Seminararbeit ≥ 9
 *  - Block II ≥ 100
 *
 * Bestehen (zusätzlich):
 *  - Block I ≥ 200 (bereits in Zulassung)
 *  - Block II ≥ 100 (bereits in Zulassung)
 *  - Gesamtnote erreichbar (P ≥ 300)
 */
export function berechneAbiturPrognose(
  blockI: BlockI,
  blockII: BlockII
): AbiturPrognose {
  const verstoesseZulassung: string[] = [];
  const verstoesseBestehen: string[] = [];

  // Block I ≥ 200
  if (blockI.punkte < 200) {
    verstoesseZulassung.push(`Block I unter 200 Punkten (aktuell ${blockI.punkte})`);
    verstoesseBestehen.push(`Block I unter 200 Punkten`);
  }

  // ≥ 32 eingebrachte HJL mit ≥ 5 Punkten
  const hjlMit5oderMehr = blockI.hjlListe.filter((h) => h >= 5).length;
  if (hjlMit5oderMehr < 32) {
    verstoesseZulassung.push(
      `Nur ${hjlMit5oderMehr} von 40 HJL mit ≥ 5 Punkten (mindestens 32 erforderlich)`
    );
  }

  // Keine eingebrachte HJL mit 0
  const hjlMitNull = blockI.hjlListe.filter((h) => h === 0).length;
  if (hjlMitNull > 0) {
    verstoesseZulassung.push(`${hjlMitNull} HJL mit 0 Punkten (nicht zulässig)`);
  }

  // Seminararbeit ≥ 9
  const seminarwert =
    blockI.seminararbeitSchriftlich !== null &&
    blockI.seminararbeitPraesentation !== null
      ? ((2 * blockI.seminararbeitSchriftlich + blockI.seminararbeitPraesentation) * 2) / 3
      : null;
  if (seminarwert !== null && seminarwert < 9) {
    verstoesseZulassung.push(
      `Seminararbeit unter 9 Punkten (aktuell ${seminarwert.toFixed(1)})`
    );
  } else if (seminarwert === null) {
    verstoesseZulassung.push('Seminararbeit noch nicht vollständig erfasst');
  }

  // Block II ≥ 100
  if (blockII.punkte < 100) {
    verstoesseZulassung.push(`Block II unter 100 Punkten (aktuell ${blockII.punkte})`);
    verstoesseBestehen.push(`Block II unter 100 Punkten`);
  }

  const zulassungErfullt = verstoesseZulassung.length === 0;

  const gesamtP = Math.round((blockI.punkte + blockII.punkte) * 100) / 100;

  // Bestehensprüfung: zusätzlich Gesamtnote
  if (gesamtP < 300) {
    verstoesseBestehen.push(`Gesamtpunktzahl unter 300 (aktuell ${gesamtP})`);
  }
  const bestehenErfullt = zulassungErfullt && verstoesseBestehen.length === 0;

  const { zehntel, note } = berechneGesamtnote(gesamtP);

  return {
    blockI,
    blockII,
    gesamtP,
    maxGesamt: 900,
    zulassung: { erfullt: zulassungErfullt, verstoesse: verstoesseZulassung },
    bestehen: { erfullt: bestehenErfullt, verstoesse: verstoesseBestehen },
    note,
    zehntel,
  };
}

/**
 * Schlägt die "besten" 40 HJL vor (nach Punkten absteigend).
 * Behauptet NICHT, dass die Auswahl gültig ist (Pflichteinbringungen außen prüfen).
 */
export function schlageBesteHJLVor(alleHjl: number[]): number[] {
  return [...alleHjl].sort((a, b) => b - a).slice(0, 40);
}

/**
 * Hochrechnung Block I bei weniger als 40 HJL: Ø × 40.
 */
export function hochrechneBlockI(hjlListe: number[]): { wert: number; anzahl: number } {
  if (hjlListe.length === 0) return { wert: 0, anzahl: 0 };
  const sum = hjlListe.reduce((a, b) => a + b, 0);
  const avg = sum / hjlListe.length;
  return { wert: avg * 40, anzahl: hjlListe.length };
}

// ============================================================================
// Zielnoten-Rechner
// ============================================================================

/**
 * Fach: Welche Punktzahl braucht die nächste Schulaufgabe (oder der nächste kleine LN)
 * für die Ziel-HJL?
 *
 * Bei (SA + Ø kleine) / 2:
 *   Ziel-HJL = (SA + Ø_kleine) / 2  →  SA = 2 × Ziel - Ø_kleine
 *
 * Bei nur Ø kleine:
 *   Ziel-HJL = Ø_kleine → nicht durch eine einzelne SA beeinflussbar (nur über Ø)
 *
 * Gibt null zurück, wenn unerreichbar (>15 oder <0).
 */
export function benoetigtePunkteFuerZielHJL(
  zielHJL: number,
  aktuellesKleinesO: number | null,
  aktuellesSA: number | null,
  nurKleiner: boolean
): { benoetigt: number | null; erreichbar: boolean; bemerkung: string } {
  if (nurKleiner) {
    return {
      benoetigt: null,
      erreichbar: false,
      bemerkung: 'Bei nur-Ø-kleine-Fächern kann eine einzelne Schulaufgabe die HJL nicht gezielt steuern.',
    };
  }

  if (aktuellesKleinesO === null) {
    return {
      benoetigt: null,
      erreichbar: false,
      bemerkung: 'Noch keine kleinen Leistungsnachweise erfasst.',
    };
  }

  const benoetigt = 2 * zielHJL - aktuellesKleinesO;
  const erreichbar = benoetigt >= 0 && benoetigt <= 15;

  let bemerkung = '';
  if (benoetigt > 15) {
    bemerkung = `Ziel-HJL ${zielHJL} unerreichbar – bräuchte ${benoetigt} Punkte (max. 15).`;
  } else if (benoetigt < 0) {
    bemerkung = `Ziel-HJL ${zielHJL} bereits sicher (auch mit 0 Punkten erreichbar).`;
  } else {
    bemerkung = `Für HJL ${zielHJL} werden ${benoetigt} Punkte benötigt.`;
  }

  return { benoetigt: erreichbar ? Math.round(benoetigt * 10) / 10 : benoetigt, erreichbar, bemerkung };
}

/**
 * Abitur: Welcher Punkteschnitt ist für die Wunschnote noch nötig?
 * Umgekehrte Zehntel-Formel: P = 1020 - (Zehntel × 18)
 * Die Formel liefert eine Annäherung; Pflichttests haben Vorrang.
 */
export function benoetigterSchnittFuerNote(wunschNote: number): { p: number; zehntel: number; hinweis: string } {
  const zehntel = Math.round(wunschNote * 10);
  const p = 1020 - zehntel * 18;
  const hinweis =
    p >= 300
      ? `Für Note ${wunschNote.toFixed(1)} sind ca. ${p} Punkte nötig (Zehntel ${zehntel}).`
      : `Note ${wunschNote.toFixed(1)} liegt unter dem Bestehensgrenzwert (P ≥ 300).`;

  return { p: Math.max(0, p), zehntel, hinweis };
}

/**
 * Prüft die gesetzlichen Pflichttests für die Gesamtnote-Formel.
 * Erwartete Ergebnisse:
 *   P=900 → 1,0 ; P=823 → 1,0 ; P=822 → 1,1
 *   P=660 → 2,0 ; P=642 → 2,1
 *   P=301 → 3,9 ; P=300 → 4,0
 */
export function prufePflichttests(): Array<{ p: number; erwartet: number; actual: number; bestanden: boolean }> {
  const tests = [
    { p: 900, erwartet: 1.0 },
    { p: 823, erwartet: 1.0 },
    { p: 822, erwartet: 1.1 },
    { p: 660, erwartet: 2.0 },
    { p: 642, erwartet: 2.1 },
    { p: 301, erwartet: 3.9 },
    { p: 300, erwartet: 4.0 },
  ];

  return tests.map((t) => {
    const { note } = berechneGesamtnote(t.p);
    const actual = note ?? 0;
    return {
      p: t.p,
      erwartet: t.erwartet,
      actual: Math.round(actual * 10) / 10,
      bestanden: Math.abs(actual - t.erwartet) < 0.001,
    };
  });
}

// ============================================================================
// Sonderformeln § 29 GSO (Kunst, Musik, Sport) – Platzhalter
// ============================================================================

/**
 * Fächer mit Sonderformel nach § 29 GSO: Kunst, Musik, Sport (und das Fach Sport allgemein).
 * Diese Funktion liefert true für Fächer, die eine Sonderformel benötigen.
 * Die exakte Berechnung muss gegen die aktuelle GSO ergänzt werden.
 */
export function hatSonderformel(_kursArt: KursArt, fachName: string): boolean {
  const nameLower = fachName.toLowerCase();
  return (
    nameLower.includes('kunst') ||
    nameLower.includes('musik') ||
    nameLower.includes('sport')
  );
}

/**
 * Berechnet die HJL nach § 29 GSO (Sonderformel).
 * Platzhalter – gibt null zurück, bis die exakte Formel aus der GSO ergänzt ist.
 * Der Aufrufer soll dann auf die Standardberechnung zurückfallen oder manuell überschreiben.
 */
export function berechneHJLSonderformel(
  _noten: Array<{ punkte: Punkte; typ: 'schulaufgabe' | 'klein'; gewichtung: number }>,
  _halbjahr: Halbjahr,
  _fachName: string
): { hjl: number | null; vorlaufig: boolean; bemerkung: string } | null {
  // TODO: Exakte § 29 GSO Formel nach Rückfrage beim Nutzer implementieren.
  // Siehe: gesetze-bayern.de – GSO Bayern, § 29
  return null;
}
