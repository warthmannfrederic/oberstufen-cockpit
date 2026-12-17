// ============================================================================
// Oberstufen-Cockpit – Bayern-Ferien & Feiertage
// Reine Logik, keine UI-Abhängigkeit.
// ============================================================================

export type FerienName =
  | 'allerheiligen'
  | 'bussbuettag'
  | 'weihnachten'
  | 'fruehjahr'
  | 'ostern'
  | 'pfingsten'
  | 'sommer'
  | 'feiertag';

export interface FerienEintrag {
  name: FerienName;
  label: string;
  start: string; // YYYY-MM-DD
  ende: string;  // YYYY-MM-DD
  ganztags: boolean;
  schuljahr: string; // z. B. "2027/28"
  typ: 'ferien' | 'feiertag';
}

/**
 * Bayern-Ferien und gesetzliche Feiertage für die Schuljahre 2027/28 und 2028/29.
 * Datenquelle: Kultusministerium Bayern (fest hinterlegt, nicht nachgeladen).
 */
const FERIEN_2027_28: FerienEintrag[] = [
  // Sommerferien 2027 enden am 13.09.2027 -> Schuljahr 2027/28 beginnt danach
  { name: 'sommer', label: 'Sommerferien 2027', start: '2027-07-31', ende: '2027-09-13', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'allerheiligen', label: 'Allerheiligenferien', start: '2027-11-02', ende: '2027-11-05', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'bussbuettag', label: 'Buß- und Bettag (unterrichtsfrei)', start: '2027-11-17', ende: '2027-11-17', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'weihnachten', label: 'Weihnachtsferien', start: '2027-12-24', ende: '2028-01-07', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'fruehjahr', label: 'Frühjahrsferien', start: '2028-02-28', ende: '2028-03-03', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'ostern', label: 'Osterferien', start: '2028-04-10', ende: '2028-04-21', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'pfingsten', label: 'Pfingstferien', start: '2028-06-06', ende: '2028-06-16', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
  { name: 'sommer', label: 'Sommerferien 2028', start: '2028-07-31', ende: '2028-09-11', ganztags: true, schuljahr: '2027/28', typ: 'ferien' },
];

const FERIEN_2028_29: FerienEintrag[] = [
  { name: 'sommer', label: 'Sommerferien 2028', start: '2028-07-30', ende: '2028-09-10', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'allerheiligen', label: 'Allerheiligenferien', start: '2028-10-30', ende: '2028-11-03', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'bussbuettag', label: 'Buß- und Bettag (unterrichtsfrei)', start: '2028-11-22', ende: '2028-11-22', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'weihnachten', label: 'Weihnachtsferien', start: '2028-12-23', ende: '2029-01-05', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'fruehjahr', label: 'Frühjahrsferien', start: '2029-02-12', ende: '2029-02-16', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'ostern', label: 'Osterferien', start: '2029-03-26', ende: '2029-04-06', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'pfingsten', label: 'Pfingstferien', start: '2029-05-22', ende: '2029-06-01', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
  { name: 'sommer', label: 'Sommerferien 2029', start: '2029-07-30', ende: '2029-09-10', ganztags: true, schuljahr: '2028/29', typ: 'ferien' },
];

// Gesetzliche Feiertage Bayern (feststehende Termine, bewegliche werden approximiert)
const FEIERTAGE_2027: FerienEintrag[] = [
  { name: 'feiertag', label: 'Neujahr', start: '2027-01-01', ende: '2027-01-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Heilige Drei Könige', start: '2027-01-06', ende: '2027-01-06', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Arbeit', start: '2027-05-01', ende: '2027-05-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Deutschen Einheit', start: '2027-10-03', ende: '2027-10-03', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Allerheiligen', start: '2027-11-01', ende: '2027-11-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Mariä Himmelfahrt', start: '2027-08-15', ende: '2027-08-15', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: '1. Weihnachtstag', start: '2027-12-25', ende: '2027-12-25', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: '2. Weihnachtstag', start: '2027-12-26', ende: '2027-12-26', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
];

const FEIERTAGE_2028: FerienEintrag[] = [
  { name: 'feiertag', label: 'Neujahr', start: '2028-01-01', ende: '2028-01-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Heilige Drei Könige', start: '2028-01-06', ende: '2028-01-06', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Arbeit', start: '2028-05-01', ende: '2028-05-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Deutschen Einheit', start: '2028-10-03', ende: '2028-10-03', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Allerheiligen', start: '2028-11-01', ende: '2028-11-01', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: 'Mariä Himmelfahrt', start: '2028-08-15', ende: '2028-08-15', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: '1. Weihnachtstag', start: '2028-12-25', ende: '2028-12-25', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
  { name: 'feiertag', label: '2. Weihnachtstag', start: '2028-12-26', ende: '2028-12-26', ganztags: true, schuljahr: '2027/28', typ: 'feiertag' },
];

const FEIERTAGE_2029: FerienEintrag[] = [
  { name: 'feiertag', label: 'Neujahr', start: '2029-01-01', ende: '2029-01-01', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: 'Heilige Drei Könige', start: '2029-01-06', ende: '2029-01-06', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Arbeit', start: '2029-05-01', ende: '2029-05-01', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: 'Tag der Deutschen Einheit', start: '2029-10-03', ende: '2029-10-03', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: 'Allerheiligen', start: '2029-11-01', ende: '2029-11-01', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: 'Mariä Himmelfahrt', start: '2029-08-15', ende: '2029-08-15', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: '1. Weihnachtstag', start: '2029-12-25', ende: '2029-12-25', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
  { name: 'feiertag', label: '2. Weihnachtstag', start: '2029-12-26', ende: '2029-12-26', ganztags: true, schuljahr: '2028/29', typ: 'feiertag' },
];

/** Alle Ferien + Feiertage für beide Schuljahre. */
export const ALLE_FERIEN: FerienEintrag[] = [
  ...FERIEN_2027_28,
  ...FERIEN_2028_29,
  ...FEIERTAGE_2027,
  ...FEIERTAGE_2028,
  ...FEIERTAGE_2029,
];

/**
 * Gibt alle Ferien/Feiertage für ein Schuljahr zurück.
 */
export function ferienFuerSchuljahr(schuljahr: string): FerienEintrag[] {
  return ALLE_FERIEN.filter((f) => f.schuljahr === schuljahr);
}

/**
 * Prüft, ob ein Datum in den Ferien liegt.
 */
export function istFerienTag(dateString: string, schuljahr: string): boolean {
  const d = new Date(dateString + 'T00:00:00');
  const ferien = ferienFuerSchuljahr(schuljahr);
  return ferien.some((f) => {
    const s = new Date(f.start + 'T00:00:00');
    const e = new Date(f.ende + 'T00:00:00');
    e.setDate(e.getDate() + 1); // ende inklusiv
    return d >= s && d < e;
  });
}

/**
 * Gibt den Ferien-Eintrag für ein Datum zurück, falls zutreffend.
 */
export function ferienFuerDatum(dateString: string, schuljahr: string): FerienEintrag | null {
  const d = new Date(dateString + 'T00:00:00');
  const ferien = ferienFuerSchuljahr(schuljahr);
  const match = ferien.find((f) => {
    const s = new Date(f.start + 'T00:00:00');
    const e = new Date(f.ende + 'T00:00:00');
    e.setDate(e.getDate() + 1);
    return d >= s && d < e;
  });
  return match ?? null;
}

/**
 * Prüft, ob ein Datum ein schulischer Feiertag ist (auch in Ferien).
 */
export function istFeiertag(dateString: string, schuljahr: string): boolean {
  const f = ferienFuerDatum(dateString, schuljahr);
  return f !== null && f.typ === 'feiertag';
}

/**
 * Prüft, ob unterrichtsfrei (Ferien ODER Feiertag).
 */
export function istUnterrichtsfrei(dateString: string, schuljahr: string): boolean {
  return ferienFuerDatum(dateString, schuljahr) !== null;
}
