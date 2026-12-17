import {
  terminZuIcs,
  alleTermineZuIcs,
  icsZuTerminen,
  istGultigerICS,
  icsEscape,
  icsUnescape,
} from '../src/core/ics';
import { KalenderTermin } from '../src/models';

const beispielTermin: KalenderTermin = {
  id: 'term_123',
  updatedAt: '2027-09-13T08:00:00Z',
  titel: 'Mathe Klausur',
  beschreibung: 'Analysis, Kapitel 1–3',
  typ: 'klausur',
  fachId: 'sub_ma',
  start: '2027-10-05T08:00:00',
  ende: '2027-10-05T10:00:00',
  ganztags: false,
  farbe: '#00d4ff',
  icsUid: 'oberstufen-term_123@cockpit.local',
  erinnerungTage: [7, 1],
};

const beispielGanztags: KalenderTermin = {
  ...beispielTermin,
  id: 'term_ganztags',
  titel: 'Ferienbeginn',
  typ: 'ferien',
  start: '2027-07-31T00:00:00',
  ende: '2027-09-13T00:00:00',
  ganztags: true,
};

describe('ICS-Modul', () => {
  test('istGultigerICS erkennt gültigen Inhalt', () => {
    expect(istGultigerICS('BEGIN:VCALENDAR\nEND:VCALENDAR')).toBe(true);
    expect(istGultigerICS('kein kalender')).toBe(false);
  });

  test('icsEscape escapiert Sonderzeichen', () => {
    expect(icsEscape('a,b;c\n')).toBe('a\\,b\\;c\\n');
    expect(icsEscape('backslash\\test')).toBe('backslash\\\\test');
  });

  test('icsUnescape kehrt Escape um', () => {
    expect(icsUnescape('a\\,b\\;c\\n')).toBe('a,b;c\n');
  });

  test('terminZuIcs erzeugt gültigen ICS', () => {
    const ics = terminZuIcs(beispielTermin);
    expect(istGultigerICS(ics)).toBe(true);
    expect(ics).toContain('UID:oberstufen-term_123@cockpit.local');
    expect(ics).toContain('SUMMARY:Mathe Klausur');
    expect(ics).toContain('DESCRIPTION:Analysis\\, Kapitel 1–3');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-P7D');
    expect(ics).toContain('TRIGGER:-P1D');
  });

  test('terminZuIcs ohne icsUid generiert UID', () => {
    const ohneUid = { ...beispielTermin, icsUid: undefined };
    const ics = terminZuIcs(ohneUid);
    expect(ics).toContain('UID:oberstufen-');
  });

  test('terminZuIcs ganztägig verwendet VALUE=DATE', () => {
    const ics = terminZuIcs(beispielGanztags);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270731');
    expect(ics).toContain('DTEND;VALUE=DATE:20270913');
    expect(ics).not.toContain('T08:00:00Z');
  });

  test('alleTermineZuIcs enthält alle Termine', () => {
    const ics = alleTermineZuIcs([beispielTermin, beispielGanztags]);
    expect(istGultigerICS(ics)).toBe(true);
    expect(ics).toContain('Mathe Klausur');
    expect(ics).toContain('Ferienbeginn');
    const veventCount = (ics.match(/BEGIN:VEVENT/g) || []).length;
    expect(veventCount).toBe(2);
  });

  test('icsZuTerminen parst Export wieder ein', () => {
    const ics = terminZuIcs(beispielTermin);
    const parsed = icsZuTerminen(ics);
    expect(parsed.length).toBe(1);
    expect(parsed[0].titel).toBe('Mathe Klausur');
    expect(parsed[0].typ).toBe('klausur');
    expect(parsed[0].uid).toBe('oberstufen-term_123@cockpit.local');
  });

  test('icsZuTerminen parst mehrere Termine', () => {
    const ics = alleTermineZuIcs([beispielTermin, beispielGanztags]);
    const parsed = icsZuTerminen(ics);
    expect(parsed.length).toBe(2);
  });

  test('icsZuTerminen: ganztägiger Termin wird erkannt', () => {
    const ics = terminZuIcs(beispielGanztags);
    const parsed = icsZuTerminen(ics);
    expect(parsed[0].ganztags).toBe(true);
    expect(parsed[0].start).toBe('2027-07-31');
  });
});
