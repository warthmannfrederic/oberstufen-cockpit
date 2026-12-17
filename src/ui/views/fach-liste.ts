import { App } from 'obsidian';
import { CockpitView, COCKPIT_VIEW_TYPE } from '../base-view';
import { OberstufenVault, OBERSTUFE_ORDNER } from '../../core/vault';
import { erzeugeId, heuteISO } from '../../core/ids';
import { Subject, SubjectType, SubjectFlag } from '../../models';

export const VIEW_FACH_LISTE = 'fach-liste';

export type FachModus = 'liste' | 'formular';

export interface FachFormState {
  modus: 'neu' | 'bearbeiten';
  fach?: Subject;
}

export class FachListeView extends CockpitView {
  private vault: OberstufenVault;
  private modus: FachModus = 'liste';
  private formState: FachFormState | null = null;
  private searchTerm = '';
  private zeigeArchiviert = false;

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_FACH_LISTE;
  }

  getDisplayText(): string {
    return 'Fächer';
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    // Header
    const header = document.createElement('div');
    header.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';
    header.style.flexWrap = 'wrap';
    header.style.gap = '1rem';

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Fächer';
    header.appendChild(titel);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnNeu = document.createElement('button');
    btnNeu.className = 'cockpit-button cockpit-button--akzent';
    btnNeu.textContent = '+ Fach anlegen';
    btnNeu.onclick = () => this.oeffneFormular('neu');
    buttonGruppe.appendChild(btnNeu);

    const btnArchiv = document.createElement('button');
    btnArchiv.className = 'cockpit-button cockpit-button--geister';
    btnArchiv.textContent = this.zeigeArchiviert ? 'Archivierte ausblenden' : 'Archivierte anzeigen';
    btnArchiv.onclick = () => {
      this.zeigeArchiviert = !this.zeigeArchiviert;
      this.renderUI();
    };
    buttonGruppe.appendChild(btnArchiv);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    // Suche
    const sucheContainer = document.createElement('div');
    sucheContainer.className = 'cockpit-mb-2';
    const suchLabel = document.createElement('label');
    suchLabel.className = 'cockpit-label';
    suchLabel.textContent = 'Suchen';
    sucheContainer.appendChild(suchLabel);
    const suchInput = document.createElement('input');
    suchInput.className = 'cockpit-eingabe';
    suchInput.type = 'text';
    suchInput.placeholder = 'Fachname, Kürzel oder Lehrkraft…';
    suchInput.value = this.searchTerm;
    suchInput.oninput = (e) => {
      this.searchTerm = (e.target as HTMLInputElement).value;
      this.renderUI();
    };
    sucheContainer.appendChild(suchInput);
    this.containerEl.appendChild(sucheContainer);

    // Fächer laden
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const gefiltert = faecher.filter((f) => {
      if (!this.zeigeArchiviert && f.archiviert) return false;
      const term = this.searchTerm.toLowerCase();
      return (
        f.name.toLowerCase().includes(term) ||
        f.kurzName.toLowerCase().includes(term) ||
        f.lehrkraft.toLowerCase().includes(term)
      );
    });

    // Sortieren: nicht archiviert zuerst, dann nach sortIndex
    gefiltert.sort((a, b) => {
      if (a.archiviert !== b.archiviert) return a.archiviert ? 1 : -1;
      return (a.sortIndex ?? 0) - (b.sortIndex ?? 0);
    });

    if (gefiltert.length === 0) {
      const leer = document.createElement('div');
      leer.className = 'cockpit-karte cockpit-flex cockpit-flex--zentriert';
      leer.style.padding = '3rem';
      leer.innerHTML = `
        <div style="text-align:center">
          <div style="font-size:3rem; margin-bottom:1rem;">📚</div>
          <p style="color:var(--cockpit-farbe-text-sekundär)">Noch keine Fächer angelegt.</p>
        </div>
      `;
      this.containerEl.appendChild(leer);
      return;
    }

    // Raster: 1 Spalte auf Mobile, 2 auf Tablet, 3+ auf Desktop
    const raster = document.createElement('div');
    raster.className = 'cockpit-fach-raster';
    raster.style.display = 'grid';
    raster.style.gridTemplateColumns = 'repeat(auto-fill, minmax(260px, 1fr))';
    raster.style.gap = '1rem';

    for (const fach of gefiltert) {
      const karte = this.fachKarte(fach);
      raster.appendChild(karte);
    }
    this.containerEl.appendChild(raster);
  }

  private fachKarte(fach: Subject): HTMLElement {
    const karte = document.createElement('div');
    karte.className = 'cockpit-karte';
    karte.style.padding = '1.25rem';
    karte.style.borderLeft = `4px solid ${fach.farbe}`;

    const farbeChip = document.createElement('div');
    farbeChip.className = 'cockpit-farb-chip';
    farbeChip.style.backgroundColor = fach.farbe;
    farbeChip.title = 'Farbe';

    const titel = document.createElement('h3');
    titel.className = 'cockpit-list-item-titel';
    titel.textContent = fach.name;
    titel.style.margin = '0.25rem 0 0.125rem 0';

    const kurz = document.createElement('div');
    kurz.className = 'cockpit-list-item-subtitel';
    kurz.textContent = `${fach.kurzName} • ${this.artLabel(fach.art)}`;

    const lehrkraft = document.createElement('div');
    lehrkraft.className = 'cockpit-list-item-subtitel';
    lehrkraft.textContent = `${fach.lehrkraft} ${fach.raum ? `· ${fach.raum}` : ''}`.trim();
    lehrkraft.style.fontSize = '0.8rem';

    const flags = document.createElement('div');
    flags.style.display = 'flex';
    flags.style.gap = '0.5rem';
    flags.style.marginTop = '0.75rem';
    flags.style.flexWrap = 'wrap';
    for (const flag of fach.flags) {
      const chip = document.createElement('span');
      chip.className = 'cockpit-badge';
      chip.textContent = this.flagLabel(flag);
      chip.style.fontSize = '0.7rem';
      chip.style.background = 'rgba(255,255,255,0.06)';
      chip.style.color = 'var(--cockpit-farbe-text-sekundär)';
      chip.style.borderColor = 'rgba(255,255,255,0.15)';
      flags.appendChild(chip);
    }

    const aktionen = document.createElement('div');
    aktionen.style.display = 'flex';
    aktionen.style.gap = '0.5rem';
    aktionen.style.marginTop = '1rem';
    aktionen.style.justifyContent = 'flex-end';

    const btnBearbeiten = document.createElement('button');
    btnBearbeiten.className = 'cockpit-button cockpit-button--geister';
    btnBearbeiten.textContent = 'Bearbeiten';
    btnBearbeiten.style.flex = '1';
    btnBearbeiten.onclick = () => this.oeffneFormular('bearbeiten', fach);
    aktionen.appendChild(btnBearbeiten);

    const btnArchiv = document.createElement('button');
    btnArchiv.className = 'cockpit-button cockpit-button--geister';
    btnArchiv.textContent = fach.archiviert ? 'Wiederherstellen' : 'Archivieren';
    btnArchiv.style.flex = '1';
    btnArchiv.onclick = async () => {
      await this.vault.schreibeJSON('subjects', {
        ...fach,
        archiviert: !fach.archiviert,
      });
      this.renderUI();
    };
    aktionen.appendChild(btnArchiv);

    karte.appendChild(farbeChip);
    karte.appendChild(titel);
    karte.appendChild(kurz);
    karte.appendChild(lehrkraft);
    karte.appendChild(flags);
    karte.appendChild(aktionen);

    return karte;
  }

  private oeffneFormular(modus: 'neu' | 'bearbeiten', fach?: Subject): void {
    this.modus = 'formular';
    this.formState = { modus, fach: modus === 'bearbeiten' ? fach : undefined };
    this.renderFormular();
  }

  private async renderFormular(): Promise<void> {
    this.containerEl.empty();

    const fach = this.formState?.fach;
    const istNeu = this.formState?.modus === 'neu';

    // Zurück-Button
    const btnZurueck = document.createElement('button');
    btnZurueck.className = 'cockpit-button cockpit-button--geister';
    btnZurueck.textContent = '← Zurück';
    btnZurueck.onclick = () => {
      this.modus = 'liste';
      this.formState = null;
      this.renderUI();
    };
    this.containerEl.appendChild(btnZurueck);

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = istNeu ? 'Neues Fach anlegen' : 'Fach bearbeiten';
    this.containerEl.appendChild(titel);

    const formular = document.createElement('form');
    formular.className = 'cockpit-formular cockpit-mb-2';
    formular.id = 'cockpit-fach-formular';

    // Name
    const nameFeld = document.createElement('div');
    nameFeld.className = 'cockpit-feld';
    const nameLabel = document.createElement('label');
    nameLabel.className = 'cockpit-label';
    nameLabel.textContent = 'Fachname';
    nameFeld.appendChild(nameLabel);
    const nameInput = document.createElement('input');
    nameInput.className = 'cockpit-eingabe';
    nameInput.type = 'text';
    nameInput.placeholder = 'z. B. Mathematik';
    nameInput.value = fach?.name ?? '';
    nameInput.required = true;
    nameFeld.appendChild(nameInput);
    formular.appendChild(nameFeld);

    // Kürzel
    const kurzFeld = document.createElement('div');
    kurzFeld.className = 'cockpit-feld';
    const kurzLabel = document.createElement('label');
    kurzLabel.className = 'cockpit-label';
    kurzLabel.textContent = 'Kürzel';
    kurzFeld.appendChild(kurzLabel);
    const kurzInput = document.createElement('input');
    kurzInput.className = 'cockpit-eingabe';
    kurzInput.type = 'text';
    kurzInput.placeholder = 'z. B. MA';
    kurzInput.maxLength = 6;
    kurzInput.value = fach?.kurzName ?? '';
    kurzInput.required = true;
    kurzFeld.appendChild(kurzInput);
    formular.appendChild(kurzFeld);

    // Farbe
    const farbeFeld = document.createElement('div');
    farbeFeld.className = 'cockpit-feld';
    const farbeLabel = document.createElement('label');
    farbeLabel.className = 'cockpit-label';
    farbeLabel.textContent = 'Farbe';
    farbeFeld.appendChild(farbeLabel);
    const farbeWähler = document.createElement('div');
    farbeWähler.className = 'cockpit-farbwähler';
    const standardFarben = [
      '#00d4ff', '#00ff88', '#ff6b6b', '#ffd166', '#8338ec', '#3a86ff', '#06d6a0', '#ef476f',
    ];
    let gewählteFarbe = fach?.farbe ?? standardFarben[0];
    for (const farbe of standardFarben) {
      const chip = document.createElement('div');
      chip.className = `cockpit-farb-chip ${farbe === gewählteFarbe ? 'cockpit-farb-chip--aktiv' : ''}`;
      chip.style.backgroundColor = farbe;
      chip.onclick = () => {
        gewählteFarbe = farbe;
        farbeWähler.querySelectorAll('.cockpit-farb-chip').forEach((c) =>
          c.classList.remove('cockpit-farb-chip--aktiv')
        );
        chip.classList.add('cockpit-farb-chip--aktiv');
      };
      farbeWähler.appendChild(chip);
    }
    farbeFeld.appendChild(farbeWähler);
    formular.appendChild(farbeFeld);

    // Lehrkraft
    const lehrkraftFeld = document.createElement('div');
    lehrkraftFeld.className = 'cockpit-feld';
    const lehrkraftLabel = document.createElement('label');
    lehrkraftLabel.className = 'cockpit-label';
    lehrkraftLabel.textContent = 'Lehrkraft';
    lehrkraftFeld.appendChild(lehrkraftLabel);
    const lehrkraftInput = document.createElement('input');
    lehrkraftInput.className = 'cockpit-eingabe';
    lehrkraftInput.type = 'text';
    lehrkraftInput.placeholder = 'z. B. Müller';
    lehrkraftInput.value = fach?.lehrkraft ?? '';
    lehrkraftFeld.appendChild(lehrkraftInput);
    formular.appendChild(lehrkraftFeld);

    // Raum
    const raumFeld = document.createElement('div');
    raumFeld.className = 'cockpit-feld';
    const raumLabel = document.createElement('label');
    raumLabel.className = 'cockpit-label';
    raumLabel.textContent = 'Raum';
    raumFeld.appendChild(raumLabel);
    const raumInput = document.createElement('input');
    raumInput.className = 'cockpit-eingabe';
    raumInput.type = 'text';
    raumInput.placeholder = 'z. B. 214';
    raumInput.value = fach?.raum ?? '';
    raumFeld.appendChild(raumInput);
    formular.appendChild(raumFeld);

    // Art
    const artFeld = document.createElement('div');
    artFeld.className = 'cockpit-feld';
    const artLabel = document.createElement('label');
    artLabel.className = 'cockpit-label';
    artLabel.textContent = 'Kursart';
    artFeld.appendChild(artLabel);
    const artSelect = document.createElement('select');
    artSelect.className = 'cockpit-select';
    const artOptionen: [SubjectType, string][] = [
      ['grundkurs', 'Grundkurs'],
      ['erweitert', 'Erweitertes Niveau'],
      ['leistungsfach', 'Leistungskurs'],
      ['w_seminar', 'W-Seminar'],
      ['p_seminar', 'P-Seminar'],
    ];
    for (const [wert, label] of artOptionen) {
      const opt = document.createElement('option');
      opt.value = wert;
      opt.textContent = label;
      if (fach?.art === wert) opt.selected = true;
      artSelect.appendChild(opt);
    }
    artFeld.appendChild(artSelect);
    formular.appendChild(artFeld);

    // Flags
    const flagsFeld = document.createElement('div');
    flagsFeld.className = 'cockpit-feld';
    const flagsLabel = document.createElement('label');
    flagsLabel.className = 'cockpit-label';
    flagsLabel.textContent = 'Kennzeichen';
    flagsFeld.appendChild(flagsLabel);
    const flagsContainer = document.createElement('div');
    flagsContainer.style.display = 'flex';
    flagsContainer.style.gap = '0.75rem';
    flagsContainer.style.flexWrap = 'wrap';
    const flagOptionen: [SubjectFlag, string][] = [
      ['deutsch', 'Deutsch'],
      ['mathematik', 'Mathematik'],
      ['abiturfach', 'Abiturfach'],
      ['schriftlich', 'schriftlich'],
      ['muendlich_kolloquium', 'mündlich (Kolloquium)'],
    ];
    const gewählteFlags = new Set(fach?.flags ?? []);
    for (const [wert, label] of flagOptionen) {
      const checkboxContainer = document.createElement('label');
      checkboxContainer.style.display = 'flex';
      checkboxContainer.style.alignItems = 'center';
      checkboxContainer.style.gap = '0.5rem';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = gewählteFlags.has(wert);
      cb.onchange = () => {
        if (cb.checked) gewählteFlags.add(wert);
        else gewählteFlags.delete(wert);
      };
      const span = document.createElement('span');
      span.textContent = label;
      span.style.fontSize = '0.9rem';
      checkboxContainer.appendChild(cb);
      checkboxContainer.appendChild(span);
      flagsContainer.appendChild(checkboxContainer);
    }
    flagsFeld.appendChild(flagsContainer);
    formular.appendChild(flagsFeld);

    // Aktionen
    const aktionen = document.createElement('div');
    aktionen.className = 'cockpit-button-gruppe';
    aktionen.style.marginTop = '1rem';

    const btnSpeichern = document.createElement('button');
    btnSpeichern.type = 'submit';
    btnSpeichern.className = 'cockpit-button cockpit-button--akzent';
    btnSpeichern.textContent = istNeu ? 'Fach anlegen' : 'Änderungen speichern';
    aktionen.appendChild(btnSpeichern);

    if (!istNeu && fach) {
      const btnLöschen = document.createElement('button');
      btnLöschen.type = 'button';
      btnLöschen.className = 'cockpit-button cockpit-button--geister';
      btnLöschen.textContent = 'Löschen';
      btnLöschen.style.color = 'var(--cockpit-farbe-fehler)';
      btnLöschen.onclick = async () => {
        if (confirm(`Fach "${fach.name}" wirklich löschen?`)) {
          await this.vault.loescheDatei(this.vault.dateiPfad('subjects', fach.id));
          this.modus = 'liste';
          this.formState = null;
          this.renderUI();
        }
      };
      aktionen.appendChild(btnLöschen);
    }

    formular.appendChild(aktionen);
    this.containerEl.appendChild(formular);

    formular.onsubmit = async (e) => {
      e.preventDefault();
      const daten: Partial<Subject> = {
        name: nameInput.value.trim(),
        kurzName: kurzInput.value.trim().toUpperCase(),
        farbe: gewählteFarbe,
        lehrkraft: lehrkraftInput.value.trim(),
        raum: raumInput.value.trim(),
        art: artSelect.value as SubjectType,
        flags: Array.from(gewählteFlags),
        archiviert: fach?.archiviert ?? false,
      };

      if (!daten.name || !daten.kurzName) {
        alert('Bitte Name und Kürzel angeben.');
        return;
      }

      if (istNeu) {
        await this.vault.schreibeJSON('subjects', daten as Subject);
      } else {
        await this.vault.schreibeJSON('subjects', {
          ...fach,
          ...daten,
          updatedAt: heuteISO(),
        } as Subject);
      }

      this.modus = 'liste';
      this.formState = null;
      this.renderUI();
    };
  }

  private artLabel(art: SubjectType): string {
    const map: Record<SubjectType, string> = {
      grundkurs: 'Grundkurs',
      erweitert: 'Erweitert',
      leistungsfach: 'Leistungskurs',
      w_seminar: 'W-Seminar',
      p_seminar: 'P-Seminar',
    };
    return map[art];
  }

  private flagLabel(flag: SubjectFlag): string {
    const map: Record<SubjectFlag, string> = {
      deutsch: 'Deutsch',
      mathematik: 'Mathematik',
      abiturfach: 'Abiturfach',
      schriftlich: 'schriftlich',
      muendlich_kolloquium: 'mündlich (Kolloquium)',
    };
    return map[flag];
  }
}
