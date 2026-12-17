import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO } from '../../core/ids';
import { StundenBlock, StundenZeit, Subject } from '../../models';

export const VIEW_STUNDENPLAN = 'stundenplan';

export type StundenplanModus = 'raster' | 'zeiten' | 'fach';

export class StundenplanView extends CockpitView {
  private vault: OberstufenVault;
  private modus: StundenplanModus = 'raster';
  private ausgewählterBlockId: string | null = null;

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_STUNDENPLAN;
  }

  getDisplayText(): string {
    return 'Stundenplan';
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

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Stundenplan';
    header.appendChild(titel);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnZeiten = document.createElement('button');
    btnZeiten.className = `cockpit-button ${this.modus === 'zeiten' ? 'cockpit-button--akzent' : 'cockpit-button--geister'}`;
    btnZeiten.textContent = 'Stundenzeiten';
    btnZeiten.onclick = () => {
      this.modus = 'zeiten';
      this.ausgewählterBlockId = null;
      this.renderUI();
    };
    buttonGruppe.appendChild(btnZeiten);

    const btnRaster = document.createElement('button');
    btnRaster.className = `cockpit-button ${this.modus === 'raster' ? 'cockpit-button--akzent' : 'cockpit-button--geister'}`;
    btnRaster.textContent = 'Wochenraster';
    btnRaster.onclick = () => {
      this.modus = 'raster';
      this.ausgewählterBlockId = null;
      this.renderUI();
    };
    buttonGruppe.appendChild(btnRaster);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    if (this.modus === 'zeiten') {
      this.renderStundenzeiten(zeiten, header);
      return;
    }

    // Wochenraster Mo-Fr
    const wochentage = [
      { nr: 1, label: 'Mo' },
      { nr: 2, label: 'Di' },
      { nr: 3, label: 'Mi' },
      { nr: 4, label: 'Do' },
      { nr: 5, label: 'Fr' },
    ];

    const maxStunde = Math.max(...zeiten.map((z) => z.stunde), ...blocker.map((b) => b.stunde), 8);

    const raster = document.createElement('div');
    raster.className = 'cockpit-stundenplan-raster';
    raster.style.display = 'grid';
    raster.style.gridTemplateColumns = '80px repeat(5, 1fr)';
    raster.style.gap = '0.5rem';
    raster.style.border = '1px solid var(--cockpit-farbe-rand)';
    raster.style.borderRadius = 'var(--cockpit-radius-karte)';
    raster.style.overflow = 'hidden';

    const stundeZelle = document.createElement('div');
    stundeZelle.style.background = 'var(--cockpit-farbe-oberfläche)';
    stundeZelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
    stundeZelle.style.padding = '0.5rem';
    stundeZelle.style.fontSize = '0.8rem';
    stundeZelle.style.color = 'var(--cockpit-farbe-text-sekundär)';
    stundeZelle.textContent = 'Stunde';
    raster.appendChild(stundeZelle);

    for (const wt of wochentage) {
      const wtZelle = document.createElement('div');
      wtZelle.style.background = 'var(--cockpit-farbe-oberfläche)';
      wtZelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
      wtZelle.style.padding = '0.5rem';
      wtZelle.style.textAlign = 'center';
      wtZelle.style.fontWeight = '700';
      wtZelle.style.color = 'var(--cockpit-farbe-text)';
      wtZelle.textContent = wt.label;
      raster.appendChild(wtZelle);
    }

    for (let s = 1; s <= maxStunde; s++) {
      const zeit = zeiten.find((z) => z.stunde === s);
      const zeitLabel = zeit ? `${zeit.beginn}–${zeit.ende}` : `Stunde ${s}`;

      const stundeLabel = document.createElement('div');
      stundeLabel.style.background = 'rgba(255,255,255,0.03)';
      stundeLabel.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
      stundeLabel.style.padding = '0.5rem';
      stundeLabel.style.fontSize = '0.85rem';
      stundeLabel.style.color = 'var(--cockpit-farbe-text-sekundär)';
      stundeLabel.textContent = `${s}. ${zeitLabel}`;
      raster.appendChild(stundeLabel);

      for (const wt of wochentage) {
        const block = blocker.find((b) => b.wochentag === wt.nr && b.stunde === s);
        const zelle = document.createElement('div');
        zelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
        zelle.style.borderRight = '1px solid var(--cockpit-farbe-rand)';
        zelle.style.padding = '0.5rem';
        zelle.style.minHeight = '60px';
        zelle.style.display = 'flex';
        zelle.style.flexDirection = 'column';
        zelle.style.gap = '0.25rem';
        zelle.style.cursor = 'pointer';
        zelle.style.minHeight = 'var(--cockpit-touch-ziel-min)';

        if (block) {
          const fach = fachMap.get(block.fachId!);
          zelle.style.background = fach ? fach.farbe : 'var(--cockpit-farbe-oberfläche)';
          zelle.style.color = fach ? '#001a26' : 'var(--cockpit-farbe-text)';

          const kurz = document.createElement('div');
          kurz.style.fontWeight = '700';
          kurz.style.fontSize = '0.9rem';
          kurz.textContent = fach ? fach.kurzName : '?';
          zelle.appendChild(kurz);

          const name = document.createElement('div');
          name.style.fontSize = '0.75rem';
          name.style.opacity = '0.9';
          name.textContent = fach ? fach.name : 'Unbekannt';
          zelle.appendChild(name);

          if (block.raum) {
            const raum = document.createElement('div');
            raum.style.fontSize = '0.7rem';
            raum.style.opacity = '0.8';
            raum.textContent = block.raum;
            zelle.appendChild(raum);
          }

          zelle.onclick = () => {
            this.ausgewählterBlockId = block.id;
            this.modus = 'fach';
            this.renderUI();
          };
        } else {
          zelle.style.background = 'rgba(255,255,255,0.02)';
          zelle.style.color = 'var(--cockpit-farbe-text-sekundär)';
          zelle.textContent = '–';
          zelle.style.fontSize = '0.8rem';
          zelle.style.justifyContent = 'center';
          zelle.style.alignItems = 'center';

          zelle.onclick = () => {
            this.ausgewählterBlockId = null;
            this.modus = 'fach';
            this.renderUI();
          };
        }

        raster.appendChild(zelle);
      }
    }

    this.containerEl.appendChild(raster);

    const hinweis = document.createElement('div');
    hinweis.style.marginTop = '1rem';
    hinweis.style.fontSize = '0.85rem';
    hinweis.style.color = 'var(--cockpit-farbe-text-sekundär)';
    hinweis.innerHTML =
      '<strong>Stundenzeiten:</strong> ' +
      zeiten.length +
      ' Stunden eingerichtet.<br>' +
      '<strong>Fach eintragen:</strong> Klicke auf eine Zelle im Raster, um ein Fach zuzuweisen oder zu bearbeiten.';
    this.containerEl.appendChild(hinweis);

    if (this.modus === 'fach' && this.ausgewählterBlockId !== null) {
      const formBox = document.createElement('div');
      formBox.className = 'cockpit-karte cockpit-mt-2';
      formBox.style.padding = '1.5rem';
      formBox.innerHTML =
        '<h2 class="cockpit-titel" style="margin-top:0">Stundenblock bearbeiten</h2>' +
        '<p style="color:var(--cockpit-farbe-text-sekundär); font-size:0.9rem">' +
        'Die detaillierte Bearbeitung von Stundenblöcken (Fach, Raum, Stunde, Wochentag) ' +
        'wird in der nächsten Etappe vollständig umgesetzt.' +
        '</p>';
      this.containerEl.appendChild(formBox);
    }
  }

  private renderStundenzeiten(zeiten: StundenZeit[], header: HTMLElement): void {
    this.containerEl.empty();
    this.containerEl.appendChild(header);

    const zurück = document.createElement('button');
    zurück.className = 'cockpit-button cockpit-button--geister';
    zurück.textContent = '← Zurück zum Raster';
    zurück.onclick = () => {
      this.modus = 'raster';
      this.renderUI();
    };
    this.containerEl.appendChild(zurück);

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Stundenzeiten';
    this.containerEl.appendChild(titel);

    const untertitel = document.createElement('p');
    untertitel.className = 'cockpit-untertitel';
    untertitel.textContent = 'Lege fest, wann welche Stunde beginnt und endet.';
    this.containerEl.appendChild(untertitel);

    const liste = document.createElement('div');
    liste.className = 'cockpit-liste';

    for (let s = 1; s <= 10; s++) {
      const existing = zeiten.find((z) => z.stunde === s);
      const item = document.createElement('div');
      item.className = 'cockpit-list-item';

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const label = document.createElement('div');
      label.className = 'cockpit-list-item-titel';
      label.textContent = s + '. Stunde';
      inhalt.appendChild(label);

      const zeitenDiv = document.createElement('div');
      zeitenDiv.className = 'cockpit-list-item-subtitel';
      if (existing) {
        zeitenDiv.textContent =
          existing.beginn +
          ' – ' +
          existing.ende +
          ' (Pause danach: ' +
          existing.pauseDanachMinuten +
          ' Min.)';
      } else {
        zeitenDiv.textContent = 'Nicht eingerichtet';
      }
      inhalt.appendChild(zeitenDiv);
      item.appendChild(inhalt);

      const aktionen = document.createElement('div');
      aktionen.style.display = 'flex';
      aktionen.style.gap = '0.5rem';

      const btn = document.createElement('button');
      btn.className = 'cockpit-button cockpit-button--akzent';
      btn.textContent = existing ? 'Bearbeiten' : 'Einrichten';
      btn.style.fontSize = '0.85rem';
      btn.style.padding = '0.5rem 1rem';
      btn.onclick = () => {
        this.oeffneZeitenFormular(s, existing);
      };
      aktionen.appendChild(btn);

      item.appendChild(aktionen);
      liste.appendChild(item);
    }

    this.containerEl.appendChild(liste);
  }

  private oeffneZeitenFormular(stunde: number, existing: StundenZeit | null): void {
    const beginn = existing?.beginn ?? `${String(8 + (stunde - 1)).padStart(2, '0')}:00`;
    const ende = existing?.ende ?? `${String(9 + (stunde - 1)).padStart(2, '0')}:00`;
    const pause = existing?.pauseDanachMinuten ?? 5;

    const beginnInput = prompt('Beginn ' + stunde + '. Stunde (HH:MM):', beginn);
    if (beginnInput === null) return;
    const endeInput = prompt('Ende ' + stunde + '. Stunde (HH:MM):', ende);
    if (endeInput === null) return;
    const pauseInput = prompt('Pause danach (Minuten):', String(pause));
    if (pauseInput === null) return;

    const daten: Partial<StundenZeit> & { id?: string } = {
      stunde: stunde,
      beginn: beginnInput,
      ende: endeInput,
      pauseDanachMinuten: parseInt(pauseInput, 10) || 5,
    };

    if (existing) {
      this.vault.schreibeJSON('timetable', { ...existing, ...daten } as StundenZeit);
    } else {
      this.vault.schreibeJSON('timetable', daten as StundenZeit);
    }

    this.renderUI();
  }
}
