import {
  berechneHJL,
  berechneBlockI,
  berechneBlockII,
  berechneGesamtnote,
  berechneAbiturPrognose,
  schlageBesteHJLVor,
  hochrechneBlockI,
  benoetigtePunkteFuerZielHJL,
  benoetigterSchnittFuerNote,
  prufePflichttests,
  hatSonderformel,
  berechneHJLSonderformel,
  fachSchnitt,
  gesamtSchnitt,
} from '../src/core/gso';

describe('HJL-Berechnung', () => {
  test('Grundkurs 12/1: (SA + Ø kleine) / 2', () => {
    const r = berechneHJL(
      [
        { punkte: 10, typ: 'schulaufgabe', gewichtung: 1 },
        { punkte: 8, typ: 'klein', gewichtung: 1 },
        { punkte: 12, typ: 'klein', gewichtung: 1 },
      ],
      '12/1',
      'grundkurs',
      false,
      false
    );
    // Ø kleine = (8+12)/2 = 10, (SA+Ø)/2 = (10+10)/2 = 10
    expect(r.hjl).toBe(10);
    expect(r.vorlaufig).toBe(false);
    expect(r.warningNull).toBe(false);
  });

  test('Wert unter 1 wird nie auf 1 gerundet → 0', () => {
    const r = berechneHJL(
      [{ punkte: 0, typ: 'schulaufgabe', gewichtung: 1 }, { punkte: 0, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false
    );
    expect(r.hjl).toBe(0);
    expect(r.warningNull).toBe(true);
  });

  test('13/2 Grundkurs: nur Ø kleine', () => {
    const r = berechneHJL(
      [
        { punkte: 10, typ: 'schulaufgabe', gewichtung: 1 },
        { punkte: 8, typ: 'klein', gewichtung: 1 },
      ],
      '13/2',
      'grundkurs',
      false,
      false
    );
    expect(r.hjl).toBe(8); // nur Ø kleine = 8
    expect(r.bemerkung).toContain('Ø kleine');
  });

  test('13/2 Deutsch: (SA + Ø kleine) / 2', () => {
    const r = berechneHJL(
      [
        { punkte: 12, typ: 'schulaufgabe', gewichtung: 1 },
        { punkte: 8, typ: 'klein', gewichtung: 1 },
        { punkte: 10, typ: 'klein', gewichtung: 1 },
      ],
      '13/2',
      'grundkurs',
      true,
      false
    );
    // Ø kleine = 9, (12+9)/2 = 10.5 → kaufmännisch = 11 (gerundet auf ganze Zahl)
    // Warte: kaufmännisch rundet 10.5 auf 11? Math.round(10.5) = 11 in JS
    expect(r.hjl).toBe(11);
  });

  test('W-Seminar 12/1: nur Ø kleine', () => {
    const r = berechneHJL(
      [{ punkte: 10, typ: 'schulaufgabe', gewichtung: 1 }, { punkte: 6, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'w_seminar',
      false,
      false
    );
    expect(r.hjl).toBe(6); // nur Ø kleine
  });

  test('Vorläufig wenn SA fehlt (nicht nur-kleiner)', () => {
    const r = berechneHJL(
      [{ punkte: 8, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false
    );
    expect(r.vorlaufig).toBe(true);
    expect(r.hjl).toBe(null);
    expect(r.bemerkung).toContain('Schulaufgabe');
  });

  test('Vorläufig wenn keine kleinen LN', () => {
    const r = berechneHJL(
      [{ punkte: 10, typ: 'schulaufgabe', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false
    );
    expect(r.vorlaufig).toBe(true);
    expect(r.hjl).toBe(null);
    expect(r.bemerkung).toContain('kleine Leistungsnachweise');
  });

  test('Manuelle HJL-Override', () => {
    const r = berechneHJL(
      [{ punkte: 4, typ: 'schulaufgabe', gewichtung: 1 }, { punkte: 4, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false,
      9
    );
    expect(r.finaleHjl).toBe(9);
    expect(r.override).toBe(9);
    expect(r.warningNull).toBe(false);
  });

  test('Kaufmännische Rundung: 10.4 → 10, 10.5 → 11', () => {
    const r1 = berechneHJL(
      [{ punkte: 10, typ: 'schulaufgabe', gewichtung: 1 }, { punkte: 10, typ: 'klein', gewichtung: 1 }, { punkte: 11, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false
    );
    // Ø kleine = 10.5, (10+10.5)/2 = 10.25 → 10
    expect(r1.hjl).toBe(10);

    const r2 = berechneHJL(
      [{ punkte: 11, typ: 'schulaufgabe', gewichtung: 1 }, { punkte: 10, typ: 'klein', gewichtung: 1 }, { punkte: 11, typ: 'klein', gewichtung: 1 }],
      '12/1',
      'grundkurs',
      false,
      false
    );
    // Ø kleine = 10.5, (11+10.5)/2 = 10.75 → 11
    expect(r2.hjl).toBe(11);
  });
});

describe('Schnitt-Berechnung', () => {
  test('Fachschnitt über Halbjahre (ungerundet)', () => {
    const r = fachSchnitt([10, 12, 8, null, 11]);
    expect(r.anzahl).toBe(4);
    expect(r.wert).toBeCloseTo(10.25, 2);
  });

  test('Gesamtschnitt leer', () => {
    const r = gesamtSchnitt([]);
    expect(r.wert).toBeNull();
    expect(r.anzahl).toBe(0);
  });
});

describe('Block I', () => {
  test('40 HJL à 10 Punkte + Seminararbeit', () => {
    const hjl = Array(40).fill(10);
    const b = berechneBlockI(hjl, 12, 12);
    // 40×10 = 400, Seminar = (2×12+12)×2/3 = 36×2/3 = 24, Gesamt = 424
    expect(b.punkte).toBe(424);
    expect(b.maxPunkte).toBe(600);
  });

  test('Block I ohne Seminararbeit', () => {
    const hjl = Array(40).fill(10);
    const b = berechneBlockI(hjl, null, null);
    expect(b.punkte).toBe(400);
  });
});

describe('Block II', () => {
  test('5 Prüfungen à 10 Punkte vierfach = 200', () => {
    const b = berechneBlockII([10, 10, 10, 10, 10]);
    expect(b.punkte).toBe(200);
    expect(b.maxPunkte).toBe(300);
  });

  test('Weniger als 5 Prüfungen werden abgeschnitten', () => {
    const b = berechneBlockII([10, 10, 10]);
    expect(b.prufungen.length).toBe(3);
    expect(b.punkte).toBe(120);
  });
});

describe('Zehntel-Formel & Pflichttests', () => {
  test('P=900 → 1,0', () => {
    expect(berechneGesamtnote(900)).toEqual({ zehntel: 10, note: 1.0 });
  });

  test('P=823 → 1,0', () => {
    expect(berechneGesamtnote(823)).toEqual({ zehntel: 10, note: 1.0 });
  });

  test('P=822 → 1,1', () => {
    expect(berechneGesamtnote(822)).toEqual({ zehntel: 11, note: 1.1 });
  });

  test('P=660 → 2,0', () => {
    expect(berechneGesamtnote(660)).toEqual({ zehntel: 20, note: 2.0 });
  });

  test('P=642 → 2,1', () => {
    expect(berechneGesamtnote(642)).toEqual({ zehntel: 21, note: 2.1 });
  });

  test('P=301 → 3,9', () => {
    expect(berechneGesamtnote(301)).toEqual({ zehntel: 39, note: 3.9 });
  });

  test('P=300 → 4,0', () => {
    expect(berechneGesamtnote(300)).toEqual({ zehntel: 40, note: 4.0 });
  });

  test('P unter 300 → keine Note', () => {
    expect(berechneGesamtnote(299)).toEqual({ zehntel: null, note: null });
  });

  test('Alle Pflichttests bestehen', () => {
    const res = prufePflichttests();
    res.forEach((t) => {
      expect(t.bestanden).toBe(true);
    });
  });
});

describe('Abitur-Prognose', () => {
  test('Zulassung erfüllt bei guten Werten', () => {
    const blockI = berechneBlockI(Array(40).fill(10), 12, 12); // 424 Punkte
    const blockII = berechneBlockII([12, 12, 12, 12, 12]); // 240 Punkte
    const p = berechneAbiturPrognose(blockI, blockII);
    expect(p.zulassung.erfullt).toBe(true);
    expect(p.bestehen.erfullt).toBe(true);
    expect(p.gesamtP).toBe(664);
  });

  test('Zulassung nicht erfüllt: Block I unter 200', () => {
    const blockI = berechneBlockI(Array(40).fill(4), null, null); // 160 Punkte
    const blockII = berechneBlockII([12, 12, 12, 12, 12]); // 240
    const p = berechneAbiturPrognose(blockI, blockII);
    expect(p.zulassung.erfullt).toBe(false);
    expect(p.zulassung.verstoesse.length).toBeGreaterThan(0);
  });

  test('Zulassung nicht erfüllt: HJL mit 0 Punkten', () => {
    const hjl = Array(40).fill(10);
    hjl[0] = 0;
    const blockI = berechneBlockI(hjl, 12, 12);
    const blockII = berechneBlockII([12, 12, 12, 12, 12]);
    const p = berechneAbiturPrognose(blockI, blockII);
    expect(p.zulassung.erfullt).toBe(false);
    expect(p.zulassung.verstoesse.some((v) => v.includes('0 Punkten'))).toBe(true);
  });

  test('Seminararbeit unter 9 → Zulassungsverstoß', () => {
    const blockI = berechneBlockI(Array(40).fill(10), 6, 6); // Seminar = (12+6)*2/3 = 12, aber unter 9? Nein, 12>=9.
    // Verwende niedrigere Werte: (2*6+6)*2/3 = 12 → >=9. Um unter 9 zu kommen brauchen wir niedrigere:
    const blockI2 = berechneBlockI(Array(40).fill(10), 4, 4); // (8+4)*2/3 = 8 < 9
    const blockII = berechneBlockII([12, 12, 12, 12, 12]);
    const p = berechneAbiturPrognose(blockI2, blockII);
    expect(p.zulassung.erfullt).toBe(false);
    expect(p.zulassung.verstoesse.some((v) => v.includes('Seminararbeit'))).toBe(true);
  });
});

describe('Hochrechnung & Vorschlag', () => {
  test('Ø × 40 Hochrechnung', () => {
    const r = hochrechneBlockI([10, 12, 8]);
    // Ø = 10, × 40 = 400
    expect(r.wert).toBe(400);
    expect(r.anzahl).toBe(3);
  });

  test('Beste 40 HJL Vorschlag', () => {
    const alle = [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
    const beste = schlageBesteHJLVor(alle);
    expect(beste.length).toBe(16); // nur 16 vorhanden
    expect(beste[0]).toBe(15);
    expect(beste[beste.length - 1]).toBe(0);
  });

  test('Beste 40 von mehr als 40', () => {
    const alle = Array(50).fill(10).map((_, i) => i % 16); // Werte 0-15
    const beste = schlageBesteHJLVor(alle);
    expect(beste.length).toBe(40);
  });
});

describe('Zielnoten-Rechner', () => {
  test('Benötigte SA für Ziel-HJL', () => {
    const r = benoetigtePunkteFuerZielHJL(10, 8, null, false);
    // SA = 2*10 - 8 = 12
    expect(r.benoetigt).toBe(12);
    expect(r.erreichbar).toBe(true);
  });

  test('Unerreichbar wenn > 15', () => {
    const r = benoetigtePunkteFuerZielHJL(14, 4, null, false);
    // SA = 28 - 4 = 24 > 15
    expect(r.erreichbar).toBe(false);
    expect(r.bemerkung).toContain('unerreichbar');
  });

  test('Nur-kleiner Fach: nicht steuerbar', () => {
    const r = benoetigtePunkteFuerZielHJL(10, 8, null, true);
    expect(r.erreichbar).toBe(false);
    expect(r.benoetigt).toBeNull();
  });

  test('Wunschnote Abitur Schnitt', () => {
    const r = benoetigterSchnittFuerNote(2.0);
    // Zehntel = 20, P = 1020 - 360 = 660
    expect(r.p).toBe(660);
    expect(r.zehntel).toBe(20);
  });
});

describe('Sonderformel § 29', () => {
  test('hatSonderformel erkennt Kunst, Musik, Sport', () => {
    expect(hatSonderformel('grundkurs', 'Kunst')).toBe(true);
    expect(hatSonderformel('grundkurs', 'Musik')).toBe(true);
    expect(hatSonderformel('grundkurs', 'Sport')).toBe(true);
    expect(hatSonderformel('grundkurs', 'Mathematik')).toBe(false);
  });

  test('berechneHJLSonderformel gibt null (Platzhalter)', () => {
    const r = berechneHJLSonderformel([{ punkte: 10, typ: 'schulaufgabe', gewichtung: 1 }], '12/1', 'Kunst');
    expect(r).toBeNull();
  });
});
