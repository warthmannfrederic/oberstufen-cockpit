import {
  ferienFuerSchuljahr,
  istFerienTag,
  istUnterrichtsfrei,
  ferienFuerDatum,
  istFeiertag,
  ALLE_FERIEN,
} from '../src/core/ferien';

describe('Ferien-Modul', () => {
  test('ALLE_FERIEN enthält Einträge für beide Schuljahre', () => {
    expect(ALLE_FERIEN.length).toBeGreaterThan(0);
    const hj2728 = ALLE_FERIEN.filter((f) => f.schuljahr === '2027/28');
    const hj2829 = ALLE_FERIEN.filter((f) => f.schuljahr === '2028/29');
    expect(hj2728.length).toBeGreaterThan(0);
    expect(hj2829.length).toBeGreaterThan(0);
  });

  test('ferienFuerSchuljahr 2027/28', () => {
    const ferien = ferienFuerSchuljahr('2027/28');
    expect(ferien.length).toBeGreaterThan(0);
    expect(ferien.every((f) => f.schuljahr === '2027/28')).toBe(true);
  });

  test('Sommerferien 2027/28 enden am 13.09.2027', () => {
    const ferien = ferienFuerSchuljahr('2027/28');
    const sommer = ferien.find((f) => f.name === 'sommer' && f.start === '2027-07-31');
    expect(sommer).toBeDefined();
    expect(sommer!.ende).toBe('2027-09-13');
  });

  test('Allerheiligen 2027/28: 02.11.–05.11.2027', () => {
    const ferien = ferienFuerSchuljahr('2027/28');
    const ah = ferien.find((f) => f.name === 'allerheiligen');
    expect(ah).toBeDefined();
    expect(ah!.start).toBe('2027-11-02');
    expect(ah!.ende).toBe('2027-11-05');
  });

  test('Buß- und Bettag 2027/28: 17.11.2027', () => {
    const ferien = ferienFuerSchuljahr('2027/28');
    const bb = ferien.find((f) => f.name === 'bussbuettag');
    expect(bb).toBeDefined();
    expect(bb!.start).toBe('2027-11-17');
    expect(bb!.ende).toBe('2027-11-17');
  });

  test('Weihnachten 2027/28: 24.12.2027–07.01.2028', () => {
    const ferien = ferienFuerSchuljahr('2027/28');
    const wh = ferien.find((f) => f.name === 'weihnachten');
    expect(wh).toBeDefined();
    expect(wh!.start).toBe('2027-12-24');
    expect(wh!.ende).toBe('2028-01-07');
  });

  test('istFerienTag: während der Ferien', () => {
    expect(istFerienTag('2027-11-03', '2027/28')).toBe(true); // Allerheiligen
    expect(istFerienTag('2027-12-25', '2027/28')).toBe(true); // Weihnachten
  });

  test('istFerienTag: außerhalb der Ferien', () => {
    expect(istFerienTag('2027-09-14', '2027/28')).toBe(false); // Schulbeginn
    expect(istFerienTag('2027-06-15', '2027/28')).toBe(false); // kein Eintrag
  });

  test('istUnterrichtsfrei: Ferien und Feiertage', () => {
    expect(istUnterrichtsfrei('2027-11-03', '2027/28')).toBe(true); // Ferien
    expect(istUnterrichtsfrei('2027-11-01', '2027/28')).toBe(true); // Allerheiligen Feiertag
    expect(istUnterrichtsfrei('2027-09-14', '2027/28')).toBe(false); // Unterrichtstag
  });

  test('istFeiertag: erkennt Feiertage', () => {
    expect(istFeiertag('2027-11-01', '2027/28')).toBe(true); // Allerheiligen
    expect(istFeiertag('2027-10-03', '2027/28')).toBe(true); // Deutsche Einheit
    expect(istFeiertag('2027-11-03', '2027/28')).toBe(false); // Ferien, aber kein Feiertag
  });

  test('ferienFuerDatum gibt Eintrag zurück', () => {
    const f = ferienFuerDatum('2027-11-03', '2027/28');
    expect(f).not.toBeNull();
    expect(f!.name).toBe('allerheiligen');

    const f2 = ferienFuerDatum('2027-09-14', '2027/28');
    expect(f2).toBeNull();
  });

  test('Schuljahr 2028/29 Ferien', () => {
    const ferien = ferienFuerSchuljahr('2028/29');
    const ostern = ferien.find((f) => f.name === 'ostern');
    expect(ostern).toBeDefined();
    expect(ostern!.start).toBe('2029-03-26');
    expect(ostern!.ende).toBe('2029-04-06');
  });
});
