import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO, datumISO } from '../../core/ids';
import { StundenBlock, StundenZeit, Subject } from '../../models';
import { TagebuchEintrag } from '../../models';

export const VIEW_TAGEBUCH = 'tagebuch';

export class TagebuchView extends CockpitView {
  private vault: OberstufenVault;
  private ausgewählterTag: string = datumISO(); // YYYY-MM-DD

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_TAGEBUCH;
  }

  getDisplayText(): string {
    return 'Lerntagebuch';
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    const zeiten = await this.vault.listeOrdner<StundenZeit>('timetable');
    const blocker = await this.vault.listeOrdner<StundenBlock>('timetable');
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const fachMap = new Map<string, Subject>();
    for (const f of faecher.filter((f) => !f.archiviert)) {
      fachMap.set(f.id, f);
    }

    // Header
    const header = document.createElement('div');
    header.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';
    header.style.flexWrap = 'wrap';
    header.style.gap = '1rem';
    header.style.alignItems = 'center';

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Lerntagebuch';
    header.appendChild(titel);

    // Datumswahl
    const datumContainer = document.createElement('div');
    datumContainer.style.display = 'flex';
    datumContainer.style.alignItems = 'center';
    datumContainer.style.gap = '0.5rem';

    const datumLabel = document.createElement('label');
    datumLabel.className = 'cockpit-label';
    datumLabel.textContent = 'Tag';
    datumContainer.appendChild(datumLabel);

    const datumInput = document.createElement('input');
    datumInput.className = 'cockpit-eingabe';
    datumInput.type = 'date';
    datumInput.value = this.ausgewählterTag;
    datumInput.onchange = (e) => {
      const val = (e.target as HTMLInputElement).value;
      if (val) {
        this.ausgewählterTag = val;
        this.renderUI();
      }
    };
    datumContainer.appendChild(datumInput);

    const btnHeute = document.createElement('button');
    btnHeute.className = 'cockpit-button cockpit-button--geister';
    btnHeute.textContent = 'Heute';
    btnHeute.style.fontSize = '0.85rem';
    btnHeute.style.padding = '0.5rem 0.75rem';
    btnHeute.onclick = () => {
      this.ausgewählterTag = datumISO();
      this.renderUI();
    };
    datumContainer.appendChild(btnHeute);

    header.appendChild(datumContainer);
    this.containerEl.appendChild(header);

    // Wochentag anzeigen
    const wochentage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const d = new Date(this.ausgewählterTag + 'T00:00:00');
    const wtName = wochentage[d.getDay()];
    const wtDiv = document.createElement('div');
    wtDiv.style.fontSize = '1.1rem';
    wtDiv.style.fontWeight = '700';
    wtDiv.style.color = 'var(--cockpit-farbe-text-sekundär)';
    wtDiv.textContent = `${wtName}, ${this.ausgewählterTag}`;
    this.containerEl.appendChild(wtDiv);

    // Fächer des heutigen Stundenplans (für den ausgewählten Tag)
    const wochentagNr = d.getDay() === 0 ? 7 : d.getDay(); // So=7, Mo=1...
    const tagesBlocker = blocker.filter((b) => b.wochentag === wochentagNr);

    const fachContainer = document.createElement('div');
    fachContainer.style.marginTop = '1rem';

    const fachLabel = document.createElement('div');
    fachLabel.className = 'cockpit-label';
    fachLabel.textContent = 'Heutige Fächer (aus Stundenplan):';
    fachContainer.appendChild(fachLabel);

    const fachListe = document.createElement('div');
    fachListe.style.display = 'flex';
    fachListe.style.flexWrap = 'wrap';
    fachListe.style.gap = '0.5rem';
    fachListe.style.marginTop = '0.5rem';

    if (tagesBlocker.length === 0) {
      const kein = document.createElement('div');
      kein.style.fontSize = '0.85rem';
      kein.style.color = 'var(--cockpit-farbe-text-sekundär)';
      kein.textContent = 'Kein Unterricht an diesem Tag.';
      fachListe.appendChild(kein);
    } else {
      for (const block of tagesBlocker) {
        const fach = fachMap.get(block.fachId!);
        if (!fach) continue;

        const chip = document.createElement('button');
        chip.className = 'cockpit-button cockpit-button--geister';
        chip.style.flex = '1';
        chip.style.minWidth = '120px';
        chip.style.textAlign = 'left';
        chip.style.fontSize = '0.9rem';
        chip.textContent = `${fach.kurzName} – ${fach.name}`;
        chip.onclick = () => this.oeffneFachEintrag(fach.id, fach.name);
        fachListe.appendChild(chip);
      }
    }

    fachContainer.appendChild(fachListe);
    this.containerEl.appendChild(fachContainer);

    // Bestehende Einträge für diesen Tag laden und anzeigen
    const einträge = await this.ladeEinträgeFürTag(this.ausgewählterTag);

    const eintragContainer = document.createElement('div');
    eintragContainer.style.marginTop = '1.5rem';

    const eintragTitel = document.createElement('h2');
    eintragTitel.className = 'cockpit-titel';
    eintragTitel.textContent = 'Einträge';
    eintragContainer.appendChild(eintragTitel);

    if (einträge.length === 0) {
      const leer = document.createElement('div');
      leer.style.padding = '1rem';
      leer.style.color = 'var(--cockpit-farbe-text-sekundär)';
      leer.textContent = 'Noch keine Einträge für diesen Tag.';
      eintragContainer.appendChild(leer);
    } else {
      const liste = document.createElement('div');
      liste.className = 'cockpit-liste';

      for (const eintrag of einträge) {
        const fach = fachMap.get(eintrag.fachId);
        const item = document.createElement('div');
        item.className = 'cockpit-list-item';

        const inhalt = document.createElement('div');
        inhalt.className = 'cockpit-list-item-inhalt';

        const fachName = document.createElement('div');
        fachName.className = 'cockpit-list-item-titel';
        fachName.textContent = fach?.name ?? 'Unbekanntes Fach';
        inhalt.appendChild(fachName);

        const textDiv = document.createElement('div');
        textDiv.className = 'cockpit-list-item-subtitel';
        textDiv.textContent = eintrag.text;
        inhalt.appendChild(textDiv);
        item.appendChild(inhalt);

        const aktionen = document.createElement('div');
        aktionen.style.display = 'flex';
        aktionen.style.gap = '0.5rem';

        const btnBearbeiten = document.createElement('button');
        btnBearbeiten.className = 'cockpit-button cockpit-button--geister';
        btnBearbeiten.textContent = 'Bearbeiten';
        btnBearbeiten.style.fontSize = '0.85rem';
        btnBearbeiten.style.padding = '0.5rem 1rem';
        btnBearbeiten.onclick = () => this.oeffneFachEintrag(eintrag.fachId, fach?.name ?? '');
        aktionen.appendChild(btnBearbeiten);

        item.appendChild(aktionen);
        liste.appendChild(item);
      }

      eintragContainer.appendChild(liste);
    }

    this.containerEl.appendChild(eintragContainer);

    // Rückblick mit Suche
    const rueckblickContainer = document.createElement('div');
    rueckblickContainer.style.marginTop = '2rem';

    const rueckblickTitel = document.createElement('h2');
    rueckblickTitel.className = 'cockpit-titel';
    rueckblickTitel.textContent = 'Rückblick';
    rueckblickContainer.appendChild(rueckblickTitel);

    const sucheContainer = document.createElement('div');
    sucheContainer.className = 'cockpit-mb-2';
    const sucheLabel = document.createElement('label');
    sucheLabel.className = 'cockpit-label';
    sucheLabel.textContent = 'Suche (nach Fach oder Text):';
    sucheContainer.appendChild(sucheLabel);
    const sucheInput = document.createElement('input');
    sucheInput.className = 'cockpit-eingabe';
    sucheInput.type = 'text';
    sucheInput.placeholder = 'Suche…';
    sucheContainer.appendChild(sucheInput);
    rueckblickContainer.appendChild(sucheContainer);

    const rueckblickListe = document.createElement('div');
    rueckblickListe.className = 'cockpit-liste';

    // Alle Einträge laden (aus allen Tagebuch-Dateien)
    const alleEinträge = await this.ladeAlleEinträge();
    const gefiltertRueckblick = alleEinträge.filter((e) => {
      const term = sucheInput.value.toLowerCase();
      const fach = fachMap.get(e.fachId);
      return (
        e.text.toLowerCase().includes(term) ||
        (fach?.name.toLowerCase().includes(term) ?? false) ||
        (fach?.kurzName.toLowerCase().includes(term) ?? false)
      );
    });

    // Nach Datum absteigend sortieren
    gefiltertRueckblick.sort((a, b) => b.datum.localeCompare(a.datum));

    if (gefiltertRueckblick.length === 0) {
      const leer = document.createElement('div');
      leer.style.padding = '1rem';
      leer.style.color = 'var(--cockpit-farbe-text-sekundär)';
      leer.textContent = 'Keine Einträge gefunden.';
      rueckblickListe.appendChild(leer);
    } else {
      for (const eintrag of gefiltertRueckblick.slice(0, 20)) {
        const fach = fachMap.get(eintrag.fachId);
        const item = document.createElement('div');
        item.className = 'cockpit-list-item';

        const inhalt = document.createElement('div');
        inhalt.className = 'cockpit-list-item-inhalt';

        const titelDiv = document.createElement('div');
        titelDiv.className = 'cockpit-list-item-titel';
        titelDiv.textContent = `${eintrag.datum} · ${fach?.name ?? 'Unbekannt'}`;
        inhalt.appendChild(titelDiv);

        const textDiv = document.createElement('div');
        textDiv.className = 'cockpit-list-item-subtitel';
        textDiv.textContent = eintrag.text.length > 100 ? eintrag.text.substring(0, 100) + '…' : eintrag.text;
        inhalt.appendChild(textDiv);
        item.appendChild(inhalt);

        rueckblickListe.appendChild(item);
      }
    }

    rueckblickContainer.appendChild(rueckblickListe);
    this.containerEl.appendChild(rueckblickContainer);

    // Suche-Ereignis
    sucheInput.oninput = () => {
      this.renderUI(); // einfacher Neu-Render für Suche
    };
  }

  // ============================================================================
  // HILFSFUNKTIONEN
  // ============================================================================

  private async ladeEinträgeFürTag(datum: string): Promise<TagebuchEintrag[]> {
    // Tagebuch-Dateien sind nach Datum benannt: YYYY-MM-DD.md
    const pfad = `Oberstufe/diary/${datum}.md`;
    const file = await this.app.vault.getFileByPath(pfad);
    if (!file) return [];

    const inhalt = await this.app.vault.read(file);
    return this.parseTagebuchMarkdown(inhalt, datum);
  }

  private async ladeAlleEinträge(): Promise<TagebuchEintrag[]> {
    const dateien = await this.vault.listePfade('diary');
    const einträge: TagebuchEintrag[] = [];

    for (const datei of dateien) {
      if (!datei.endsWith('.md')) continue;
      const fullPfad = `Oberstufe/diary/${datei}`;
      const datum = datei.replace('.md', '');
      try {
        const file = await this.app.vault.getFileByPath(fullPfad);
        if (!file) continue;
        const inhalt = await this.app.vault.read(file);
        const parsed = this.parseTagebuchMarkdown(inhalt, datum);
        einträge.push(...parsed);
      } catch {
        // Fehlerhafte Dateien ignorieren
      }
    }

    return einträge;
  }

  private parseTagebuchMarkdown(inhalt: string, datum: string): TagebuchEintrag[] {
    const einträge: TagebuchEintrag[] = [];
    const zeilen = inhalt.split('\n');

    let aktuellesFach: string | null = null;
    let aktuellerText: string[] = [];

    const speichere = () => {
      if (aktuellesFach && aktuellerText.length > 0) {
        einträge.push({
          id: `${datum}_${aktuellesFach}`,
          datum,
          fachId: aktuellesFach,
          text: aktuellerText.join('\n').trim(),
          updatedAt: heuteISO(),
        });
      }
      aktuellesFach = null;
      aktuellerText = [];
    };

    for (const zeile of zeilen) {
      const fachMatch = zeile.match(/^##\s+(.+)$/);
      if (fachMatch) {
        speichere();
        aktuellesFach = fachMatch[1].trim();
        aktuellerText = [];
        continue;
      }

      if (aktuellesFach !== null) {
        aktuellerText.push(zeile);
      }
    }

    speichere();
    return einträge;
  }

  private async oeffneFachEintrag(fachId: string, fachName: string): Promise<void> {
    // Bestehenden Eintrag laden
    const einträge = await this.ladeEinträgeFürTag(this.ausgewählterTag);
    const existing = einträge.find((e) => e.fachId === fachId);

    const textDefault = existing?.text ?? '';

    const neuerText = prompt(`Eintrag für ${fachName} am ${this.ausgewählterTag}:`, textDefault);
    if (neuerText === null) return;

    // Markdown-Datei schreiben/aktualisieren
    const pfad = `Oberstufe/diary/${this.ausgewählterTag}.md`;
    let existingFile = await this.app.vault.getFileByPath(pfad);
    let inhalt = existingFile ? await this.app.vault.read(existingFile) : '';

    // Bestehenden Eintrag für dieses Fach entfernen oder hinzufügen
    const zeilen = inhalt.split('\n');
    const neuenZeilen: string[] = [];
    let gefunden = false;
    let inFachBlock = false;

    for (const zeile of zeilen) {
      const fachMatch = zeile.match(/^##\s+(.+)$/);
      if (fachMatch) {
        if (fachMatch[1].trim() === fachName) {
          inFachBlock = true;
          gefunden = true;
          neuenZeilen.push(zeile);
          neuenZeilen.push(neuerText);
          continue;
        } else {
          inFachBlock = false;
        }
      }

      if (!inFachBlock) {
        neuenZeilen.push(zeile);
      }
    }

    if (!gefunden) {
      if (neuenZeilen.length > 0 && neuenZeilen[neuenZeilen.length - 1].trim() !== '') {
        neuenZeilen.push('');
      }
      neuenZeilen.push(`## ${fachName}`);
      neuenZeilen.push(neuerText);
    }

    const neuerInhalt = neuenZeilen.join('\n').trimEnd() + '\n';

    if (existingFile) {
      await this.app.vault.modify(existingFile, neuerInhalt);
    } else {
      await this.app.vault.create(pfad, neuerInhalt);
    }

    this.renderUI();
  }
}
