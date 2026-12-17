# Installation – Oberstufen-Cockpit

Dieses Plugin ist **nicht** im offiziellen Obsidian-Verzeichnis. Du installierst es über das Community-Plugin **BRAT** (Beta Reviewer's Auto-update Tool). Danach bekommst du auch automatisch Updates.

## Was du brauchst

- Obsidian installiert auf deinem Gerät (iPad, MacBook oder Handy)
- Ein Vault (dein Ordner mit Notizen)
- Eine Internetverbindung (für die erste Installation und Updates)

## Schritt 1: Community-Plugins aktivieren und BRAT installieren

1. Öffne Obsidian und gehe zu **Einstellungen → Community-Plugins**.
2. Klicke auf **Durchsuchen**.
3. Suche nach **BRAT** und installiere es.
4. Aktiviere BRAT.

> **Tipp:** Wenn Community-Plugins noch nicht aktiviert sind, musst du zuerst oben rechts den Modus „Community-Plugins" einschalten und bestätigen, dass du Plugins von Drittanbietern zulassen möchtest.

## Schritt 2: Oberstufen-Cockpit über BRAT hinzufügen

1. Öffne die **BRAT-Einstellungen** (in den Obsidian-Einstellungen unter den installierten Community-Plugins).
2. Klicke auf **Add a beta plugin**.
3. Gib ein: `warthmannfrederic/oberstufen-cockpit`
4. Bestätige.
5. Gehe zurück zu **Einstellungen → Community-Plugins** und aktiviere **Oberstufen-Cockpit**.

Das Plugin ist jetzt installiert und erscheint in deiner Seitenleiste (Ribbon) und im Befehlsmenü.

## Schritt 3: Gleiches auf iPad, MacBook und Handy

Wiederhole Schritte 1 und 2 auf jedem Gerät, auf dem du das Plugin nutzen willst.

**Was der Vault-Sync mitbringt:**
Wenn dein Vault-Ordner (inklusive `.obsidian/`) über ein externes Sync-Tool (z. B. Syncthing, iCloud, Dropbox) synchronisiert wird, bringt der Sync bereits Folgendes mit:

- Die Plugin-Dateien (`main.js`, `manifest.json`, `styles.css`) landen automatisch auf allen Geräten.
- Deine Daten (Noten, Stundenplan, Tagebuch usw. unter `Oberstufe/`) werden abgeglichen.

**Aber:** Das Plugin muss auf **jedem Gerät einzeln aktiviert** werden. Obsidian merkt sich die Aktivierung pro Gerät, nicht im Vault. Öffne also auf jedem Gerät einmal die Community-Plugin-Einstellungen und aktiviere Oberstufen-Cockpit.

## Schritt 4: Updates einspielen

BRAT prüft automatisch, ob es eine neue Version im GitHub-Repository gibt, und bietet sie dir an. Du musst nichts weiter tun – einfach in BRAT nach Updates suchen und installieren.

## Ersatzweg: Ohne BRAT (von Hand kopieren)

Wenn BRAT nicht funktioniert, kannst du das Plugin auch manuell installieren:

1. Lade die drei Dateien vom GitHub-Release herunter:
   - `main.js`
   - `manifest.json`
   - `styles.css`
2. Erstelle im Vault den Ordner `.obsidian/plugins/oberstufen-cockpit/` (der Name muss exakt so geschrieben sein, alles klein).
3. Kopiere die drei Dateien hinein.
4. Aktiviere das Plugin in den Obsidian-Einstellungen unter Community-Plugins.

Für ein Update wiederholst du das mit den neuen Dateien aus dem neuesten Release.

## Neue Version veröffentlichen (für den Maintainer)

So wird eine neue Version des Plugins veröffentlicht:

1. Die Versionsnummer in `manifest.json` und `package.json` hochsetzen (z. B. `0.1.0` → `0.1.1`, Format x.y.z).
2. `npm run build` ausführen (erzeugt `main.js`).
3. `npm test` ausführen (alle Tests müssen grün sein).
4. Einen neuen Git-Tag erstellen, exakt gleich der Versionsnummer ohne `v` (z. B. `0.1.1`).
5. Den Tag pushen: `git push origin <tag>`.
6. Ein GitHub-Release erstellen mit `gh release create <tag> main.js manifest.json styles.css --title "... --notes "..."`.
7. Die drei Dateien als einzelne Dateien anhängen (kein ZIP).

BRAT erkennt den neuen Tag automatisch und bietet das Update an.
