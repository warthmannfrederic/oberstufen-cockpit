# Oberstufen-Cockpit — Plan (Stand vor Umsetzung)

## 1. Ziel
Obsidian-Plugin für Schüler der Qualifikationsphase (G9, 12/1–13/2, ab 09/2027) an bayerischen Gymnasien.
- Oberfläche auf Deutsch, per Du
- Läuft auf iPad, MacBook, Android-Handy (Desktop + Mobile)
- `isDesktopOnly: false`, keine Node-/Electron-APIs, Dateizugriff nur über Obsidian-API
- Kein Server, kein Login, kein Tracking, offline voll nutzbar
- Synchronisation läuft ausschließlich über den Vault-Ordner (extern: Syncthing/iCloud)

---

## 2. Datenhaltung (sync-sicher)

### Wurzelordner
```
Oberstufe/
├── schema.json               # Schema-Version + Migration-Info
├── meta.json                 # Globale Einstellungen (Farben, Schuljahr, ICS-Erinnerungen, Effekte etc.)
├── subjects/                 # eine Datei pro Fach: <id>.json
├── timetable/                # <id>.json (Stundenblöcke)
├── calendar/                 # eine Datei pro Termin: <id>.json
├── holidays/                 # Bayern-Ferien & Feiertage (fest eingebaut, optional überschreibbar)
├── tasks/                    # Hausaufgaben & Abgaben: <id>.json
├── learning/                 # Lern-Tracker: Checklisten + Timer-Stempel: <id>.json
├── diary/                    # Lerntagebuch: eine Markdown-Datei pro Tag: YYYY-MM-DD.md
├── grades/                   # Noten: eine Datei pro Note: <id>.json
├── export/                   # manuelle Exporte (ICS, JSON-Backup)
└── sync-conflicts/           # erkannte Konfliktdateien (.sync-conflict-...)
```

### Gemeinsames Datenformat
Jede Datei hat stabile ID + `updatedAt` (ISO-8601):
```json
{
  "id": "sub_abc123",
  "updatedAt": "2027-09-13T08:00:00Z",
  ...
}
```

### Konflikt-Erkennung
- Dateien mit `sync-conflict` im Namen oder Obsidian-Konflikt-Muster werden gescannt und in einer eigenen Ansicht aufgelistet.
- Nie stillschweigend überschreiben oder löschen.
- Änderungen außerhalb des Plugins (Dateisystem) werden beim Fokus-Return erkannt (`app.vault.on('modify')`, `on('rename')`, `on('delete')`) und die Ansicht neu geladen.

### Schema & Migration
- `schema.json` speichert aktuelle Version.
- Migrationen als reines TS-Modul ohne UI-Abhängigkeit, getestet.
- Fehlerhafte Dateien werden gemeldet, nicht verworfen.

---

## 3. Technische Struktur (Obsidian-Beispiel-Plugin-ähnlich)

```
oberstufen-cockpit/
├── main.ts                   # Plugin-Einstieg, registriert Views, Commands, Settings
├── manifest.json             # id: oberstufen-cockpit, isDesktopOnly: false
├── styles.css                # Plugin-eigene Styles (isoliert)
├── package.json / tsconfig.json
├── src/
│   ├── core/
│   │   ├── vault.ts          # Obsidian-Vault-Helfer (lesen/schreiben, Konflikt-Scan)
│   │   ├── schema.ts         # Schema-Version + Migrationen (getestet, kein UI)
│   │   ├── ids.ts            # Stabile ID-Generierung
│   │   └── events.ts         # External-Change-Watcher
│   │   ├── gso.ts            # GSO-Berechnungen (HJL, Abitur-Prognose, Zielnoten, pflichtgetestet)
│   │   └── ics.ts            # .ICS Export/Import (VALARM, stabile UID)
│   ├── models/               # TypeScript-Interfaces für alle Entitäten
│   ├── ui/
│   │   ├── views/            # Obsidian-Views (Dashboard, Fächer, Stundenplan, Kalender, ...)
│   │   ├── components/       # Wiederverwendbare UI-Bausteine (Ringe, Ampeln, Timer, Diagramme)
│   │   ├── theme.ts          # CSS-Variablen (Nachtblau, Chromblau, Animationen)
│   │   └── mobile.ts         # Touch/Zielgrößen, Safe Areas, Tastatur
│   └── wizard.ts             # Erststart-Assistent
├── tests/
│   └── gso.test.ts           # Tests für GSO-Modul
├── README.md
└── vault-example/            # optionale Beispieldaten (zum Testen löschbar)
```

### Design-System
- Grundfarbe: fast schwarzes Nachtblau
- Akzent: Chromblau
- Feine leuchtende Kanten, halbtransparente Karten, klare Typografie
- Ambienter Hintergrund: langsam fließende dunkle chromblaue Lichtfelder, dezent Metallschimmer, feines Raster
- Animationen: transform/opacity (GPU), pausiert bei nicht sichtbarer Ansicht, `prefers-reduced-motion` + Schalter „Effekte reduzieren“
- Touch-Ziele ≥ 44 px, Safe Areas, Bildschirmtastatur beachten, nichts nur per Hover
- Zuerst iPad (hoch + quer), dann Desktop und Handy

---

## 4. Screens (Views)

| Screen | Inhalt |
|--------|--------|
| **Dashboard** | Heutiger Stundenplan, nächste Klausuren/Abgaben mit Countdown, offene Hausaufgaben, Lernfortschritt, aktueller Notenschnitt, Schnellbuttons (Note, Hausaufgabe, Timer, Tagebuch) |
| **Fächer** | Anlegen/Bearbeiten/Archivieren: Name, Kürzel, Farbe, Lehrkraft, Raum, Art (GK/EK/LK/W-Sem/P-Sem), Kennzeichen Deutsch/Mathematik/Abiturfach/schriftlich/mündlich (Kolloquium) |
| **Stundenplan** | Wochenraster Mo–Fr, frei einstellbare Stundenzeiten, Doppelstunden, Freistunden |
| **Kalender** | Monats-/Wochen-/Listenansicht: Klausuren, Abgaben, Referate, private Termine, Ferien. `.ics` Export (einzel/gesamt, VALARM 7T/1T einstellbar, stabile UID), `.ics` Import, Hinweisbanner beim Öffnen (keine Push bei geschlossenem Obsidian) |
| **Hausaufgaben & Abgaben** | Fach, Titel, Beschreibung, fällig am, Priorität, Status. Sortiert nach Fälligkeit, überfällig hervorgehoben, Vorschlag „bis zur nächsten Stunde“ aus Stundenplan |
| **Lern-Tracker** | Themen-Checkliste pro Klausur/Abgabe, Ampel pro Thema (unsicher/geht so/sitzt), Lernzeit-Timer (überlebt App-Wechsel/Neustart via Zeitstempel), manuelle Nachträge, Fortschrittsring, Tage bis Termin, Lernzeit pro Woche |
| **Lerntagebuch** | Pro Tag & Fach Freitext „Was haben wir gemacht und gelernt?“. Fächer des heutigen Stundenplans oben. Rückblick nach Tag/Fach mit Suche. |
| **Noten** | Notenpunkte 0–15 je Fach & Halbjahr, Schulaufgabe + kleine Nachweise (mündlich/schriftlich/praktisch) mit Datum & Gewichtung (Std. 1). HJL-Berechnung nach Regeln, vorläufig bei fehlenden Bestandteilen, manuelle HJL-Override, Warnung bei 0 Punkte HJL. Schnitte je Fach/HJL/gesamt (2 Nachkommastellen, ungerundet anzeigen). |
| **Abitur-Prognose** | Block I (40 HJL, Seminararbeit ×2), Block II (5 Prüfungen ×4), Zulassungs- & Bestehensregeln, Eingebrachte HJL wählbar (Vorschlag „beste“, keine Garantie), Hochrechnung Ø×40 bei < 40 HJL, Block II per Schieberegler, Gesamtnote `Zehntel = max(10, floor((1020−P)/18))` nur P ≥ 300, Pflichttests |
| **Zielnoten-Rechner** | Fach: benötigte Punkte für Ziel-HJL (Schulaufgabe/nächster kleiner Nachweis); Abitur: nötiger Schnitt für Wunschnote |
| **Diagramme** | Verlauf je Fach über Halbjahre, Einzelnoten über Zeit, Fächervergleich, Prognose-Entwicklung |
| **Export/Import** | Komplett-Backup als JSON, `.ics` Export |
| **Einstellungen** | ICS-Erinnerungen, Effekte reduzieren, Schule/Schuljahr, Datenpfad, Backup |
| **Konflikte** | Liste erkannte Sync-Konfliktdateien |
| **Wizard** | Erststart: Fächer + Stundenplan, optionale Beispieldaten, löschbar |

---

## 5. Fach-spezifische Regeln (GSO Bayern) — Prüfpflicht vor Umsetzung

HJL (12/1 bis 13/1): `(Schulaufgabe + Ø kleine) / 2`
13/2: Deutsch, Mathematik, LK ebenso. GK-Fächer: nur `Ø kleine`. W-Seminar 12/1+12/2: nur `Ø kleine`.
Kaufmännische Rundung erst am Endergebnis, Zwischenwerte nicht. Wert < 1 wird nie auf 1 gerundet → 0.
Fehlender Bestandteil → „vorläufig“.
Sonderformeln § 29 GSO (Kunst, Musik, Sport, Fach Sport) prüfen und umsetzen.
Manuelle HJL-Überschreibung möglich. 0 Punkte HJL deutlich warnen.

Abitur:
- Block I: genau 40 HJL (0–15), max. 600. Seminararbeit wie 2 HJL (0–30): `(2 × schriftliche Arbeit + Prüfungsgespräch) × 2/3`.
- Block II: 5 Prüfungen, jede vierfach, max. 300.
- Zulassung: Block I ≥ 200, ≥ 32 eingebrachte HJL mit ≥ 5 Punkten, keine eingebrachte HJL mit 0, Seminararbeit ≥ 9, Block II ≥ 100.
- Nutzer markiert eingebrachte HJL; App schlägt beste vor, behauptet keine Gültigkeit. Pflichteinbringungen nach Anlage GSO als Checkliste, Unklares offen.
- < 40 HJL: Block I als `Ø × 40` hochrechnen; Block II Annahmen per Schieberegler.
- Gesamtnote: `Zehntel = max(10, floor((1020 − P) / 18))`, Note = Zehntel/10, nur P ≥ 300.
- Pflichttests: P=900 → 1,0; P=823 → 1,0; P=822 → 1,1; P=660 → 2,0; P=642 → 2,1; P=301 → 3,9; P=300 → 4,0.

Ferien Bayern (fest hinterlegt):
| Ferien | 2027/28 | 2028/29 |
| Allerheiligen | 02.11.–05.11.2027 | 30.10.–03.11.2028 |
| Buß- und Bettag | 17.11.2027 | 22.11.2028 |
| Weihnachten | 24.12.2027–07.01.2028 | 23.12.2028–05.01.2029 |
| Frühjahr | 28.02.–03.03.2028 | 12.02.–16.02.2029 |
| Ostern | 10.04.–21.04.2028 | 26.03.–06.04.2029 |
| Pfingsten | 06.06.–16.06.2028 | 22.05.–01.06.2029 |
| Sommer | 31.07.–11.09.2028 | 30.07.–10.09.2029 |
Schuljahr 2027/28 beginnt nach Sommerferien (Ende 13.09.2027).

Gesetzliche Feiertage Bayern ergänzen.

---

## 6. Umsetzungs-Etappen (jede lauffähig & testbar)

1. **Grundgerüst, Design, Fächer** — Plugin-Struktur, manifest, Styles, Vault-Helfer, Schema, Fächer-CRUD
2. **Noten mit Tests** — GSO-Modul (getestet), Noten-Erfassung, HJL, Schnitte, Prognose, Zielnoten, Diagramme
3. **Stundenplan, Kalender, Ferien, .ics** — Stundenplan, Kalender-Views, Bayern-Ferien, ICS Export/Import
4. **Hausaufgaben, Lern-Tracker, Timer** — Aufgaben-CRUD, Checklisten, Ampeln, Timer mit Zeitstempeln
5. **Lerntagebuch, Dashboard, Feinschliff** — Tagebuch (Markdown pro Tag), Dashboard, Wizard, Export/Import, README, Mobile-Anpassung

Nach jeder Etappe: Build + Tests ausführen, kurzen Bericht (was geht, offen, zu prüfend auf iPad/Mac/Android).

---

## 7. Fertig-Kriterien
- Build und Tests fehlerfrei
- Start & Bedienung auf iPad, Mac, Android-Handy
- Änderung auf Gerät A erscheint nach Sync auf Gerät B ohne Datenverlust
- README auf Deutsch: Installation, Sync-Einrichtung (Plugin auf jedem Gerät aktivieren), Sicherung, Kalender-Export
- Erster Start: Assistent führt durch Fächer + Stundenplan; optionale Beispieldaten, mit einem Klick löschbar

---

**Nächster Schritt:** Bitte bestätige diesen Plan (oder nenne Änderungen), dann beginne ich mit Etappe 1.
