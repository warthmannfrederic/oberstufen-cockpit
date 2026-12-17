# Oberstufen-Cockpit

Obsidian-Plugin für die Qualifikationsphase (G9) am bayerischen Gymnasium – Noten, Stundenplan, Kalender, Lerntagebuch, Abitur-Prognose.

**Oberfläche: Deutsch, per Du.** Läuft auf iPad, MacBook und Handy (Android / iPhone).

---

## Installation (über BRAT)

Dieses Plugin ist **nicht** im offiziellen Obsidian-Verzeichnis. Es wird über das Community-Plugin **BRAT** (Beta Reviewer's Auto-update Tool) installiert:

1. In Obsidian auf **Einstellungen → Community-Plugins → Durchsuchen** gehen und **BRAT** installieren + aktivieren.
2. In den BRAT-Einstellungen auf **Add a beta plugin** klicken.
3. `warthmannfrederic/oberstufen-cockpit` eintragen und bestätigen.
4. Das Oberstufen-Cockpit-Plugin in den Community-Plugin-Einstellungen aktivieren.

Alternativ manuell:
1. `manifest.json`, `main.js` und `styles.css` in einen Ordner `.obsidian/plugins/oberstufen-cockpit/` im Vault kopieren (Ordnername exakt wie die Plugin-ID `oberstufen-cockpit`, alles klein).
2. Plugin in den Einstellungen aktivieren.

**Wichtig:** Das Plugin muss auf **jedem Gerät einzeln aktiviert** werden, das am Sync teilnimmt (z. B. iPad, MacBook, Handy). Die Daten liegen im Vault und werden durch dein externes Sync-Tool (Syncthing, iCloud, Dropbox etc.) abgeglichen.

**Wichtig:** Das Plugin muss auf **jedem Gerät einzeln aktiviert** werden, das am Sync teilnimmt (z. B. iPad, MacBook, Handy). Die Daten liegen im Vault und werden durch dein externes Sync-Tool (Syncthing, iCloud, Dropbox etc.) abgeglichen.

---

## Erster Start (Einrichtungsassistent)

Beim ersten Start öffnet sich automatisch ein kurzer Assistent, der dich durch Folgendes führt:

1. **Fächer anlegen** – Name, Kürzel, Farbe, Lehrkraft, Raum, Kursart (Grundkurs, Leistungskurs, W-Seminar, …), Kennzeichen (Deutsch, Mathematik, Abiturfach, schriftlich, mündlich/Kolloquium).
2. **Stundenplan** – Stundenzeiten (8 Stunden, 8:00–15:00) und erste Zuordnung der Fächer zu Wochentagen und Stunden.
3. **Abschluss** – Optional: Beispieldaten anlegen (kann später mit einem Klick gelöscht werden).

Nach dem Assistenten öffnet sich das **Dashboard** als zentrale Übersicht.

---

## Sync-Einrichtung (Syncthing / iCloud / extern)

Das Plugin speichert alle Daten sichtbar im Vault unter `Oberstufe/`. Es baut **keinen eigenen Sync**.

1. Richte dein externes Sync-Tool so ein, dass der gesamte Vault-Ordner (inkl. `Oberstufe/`) synchronisiert wird.
2. Aktiviere das Oberstufen-Cockpit-Plugin auf **jedem Gerät**, das darauf zugreifen soll.
3. Öffne das Plugin auf jedem Gerät mindestens einmal, damit die Ordnerstruktur (`Oberstufe/subjects/`, `Oberstufe/grades/`, …) angelegt wird.
4. Danach erscheinen Änderungen, die du auf einem Gerät machst, automatisch auf den anderen – sobald der Sync durchgelaufen ist.

**Hinweis:** Das Plugin erkennt externe Änderungen (z. B. durch Syncthing) und lädt die Ansicht neu. Sync-Konfliktdateien werden in einer eigenen Ansicht aufgelistet und niemals still überschrieben.

---

## Funktionen (Übersicht)

| Bereich | Was du kannst |
|---|---|
| **Dashboard** | Heutiger Stundenplan, nächste Klausuren/Abgaben mit Countdown, offene Hausaufgaben, Notenschnitt, Lernfortschritt, Lernzeit, Abitur-Prognose-Vorschau, Schnellbuttons |
| **Fächer** | Fächer anlegen, bearbeiten, archivieren; keine vorgegebenen Fächer |
| **Stundenplan** | Wochenraster Mo–Fr, eigene Stundenzeiten, Doppelstunden, Freistunden |
| **Kalender** | Monat/Woche/Liste für Klausuren, Abgaben, Referate, Termine, Ferien (Bayern). `.ics`-Export/Import mit Erinnerungen |
| **Hausaufgaben & Abgaben** | Fach, Titel, Fälligkeit, Priorität, Status; überfällige Einträge hervorgehoben |
| **Lern-Tracker** | Themen-Checkliste, Ampel (unsicher/geht so/sitzt), Lernzeit-Timer, Fortschrittsring, Tage bis Termin |
| **Lerntagebuch** | Pro Tag & Fach ein Freitext-Eintrag als Markdown, Fächer des Stundenplans oben, Rückblick mit Suche |
| **Noten** | Punkte 0–15, Halbjahresleistung, Schnitte, Abitur-Prognose, Zielnoten-Rechner |
| **Export/Import** | Komplett-Backup als JSON, `.ics`-Kalenderexport |

---

## Datensicherheit & Backup

- Alle Daten liegen **lokal im Vault** unter `Oberstufe/`. Kein Server, kein Login, kein Tracking.
- Viele kleine Dateien (eine pro Fach, Note, Aufgabe …) mit stabiler ID – sync-freundlich.
- Lerntagebuch als lesbares Markdown, strukturierte Daten als JSON.
- **Backup:** Kopiere regelmäßig den `Oberstufe/`-Ordner oder erstelle über das Plugin einen Komplett-Export (JSON).
- Fehlerhafte Dateien werden gemeldet, nicht verworfen.

---

## Hinweise

- **Kalender-Erinnerungen** funktionieren nur, wenn Obsidian geöffnet ist. Bei geschlossenem Obsidian übernimmt die Kalender-App die Erinnerung (über den `.ics`-Export). Das Plugin verspricht **keine Push-Benachrichtigungen**.
- Die Abitur-Prognose ist eine **unverbindliche Schätzung**.
- Die § 29 GSO Sonderformeln (Kunst, Musik, Sport) sind als Platzhalter hinterlegt und können noch nicht automatisch berechnet werden – bitte HJL für diese Fächer manuell überschreiben.
- Bei Fragen zu den Noten-Regeln (GSO Bayern) wird auf die aktuelle GSO und www.gymnasiale-oberstufe.bayern.de verwiesen.

---

## Entwicklung

Das Plugin ist in TypeScript geschrieben und baut mit esbuild:

```bash
npm install
npm run build   # erzeugt main.js
npm run dev     # Watch-Modus für Entwicklung
npm test        # Jest-Tests (GSO-Modul, Ferien, ICS, Schema)
```

## Lizenz

Private Nutzung – kein kommerzielles Produkt.
