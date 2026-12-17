import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO, datumISO } from '../../core/ids';
import { Aufgabe, Subject } from '../../models';

export const VIEW_AUFGABEN = 'aufgaben';

export type AufgabeModus = 'liste' | 'formular';

export class AufgabenView extends CockpitView {
  private vault: OberstufenVault;
  private modus: AufgabeModus = 'liste';
  private filterStatus: 'alle' | 'offen' | 'erledigt' = 'offen';
  private searchTerm = '';

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_AUFGABEN;
  }

  getDisplayText(): string {
    return 'Hausaufgaben & Abgaben';
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    const aufgaben = await this.vault.listeOrdner<Aufgabe>('tasks');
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
    titel.textContent = 'Hausaufgaben & Abgaben';
    header.appendChild(titel);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnNeu = document.createElement('button');
    btnNeu.className = 'cockpit-button cockpit-button--akzent';
    btnNeu.textContent = '+ Aufgabe';
    btnNeu.onclick = () => this.oeffneFormular('neu');
    buttonGruppe.appendChild(btnNeu);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    // Filter: Status
    const statusGruppe = document.createElement('div');
    statusGruppe.style.display = 'flex';
    statusGruppe.style.gap = '0.5rem';
    statusGruppe.style.border = '1px solid var(--cockpit-farbe-rand)';
    statusGruppe.style.borderRadius = 'var(--cockpit-radius-button)';
    statusGruppe.style.overflow = 'hidden';
    statusGruppe.style.background = 'var(--cockpit-farbe-oberfläche)';

    const statusBtn = (label: string, wert: 'alle' | 'offen' | 'erledigt') => {
      const btn = document.createElement('button');
      btn.className = `cockpit-button ${this.filterStatus === wert ? 'cockpit-button--akzent' : ''}`;
      btn.style.fontSize = '0.85rem';
      btn.style.padding = '0.5rem 0.75rem';
      btn.textContent = label;
      btn.onclick = () => { this.filterStatus = wert; this.renderUI(); };
      return btn;
    };

    statusGruppe.appendChild(statusBtn('Alle', 'alle'));
    statusGruppe.appendChild(statusBtn('Offen', 'offen'));
    statusGruppe.appendChild(statusBtn('Erledigt', 'erledigt'));
    this.containerEl.appendChild(statusGruppe);

    // Suche
    const sucheContainer = document.createElement('div');
    sucheContainer.className = 'cockpit-mb-2';
    sucheContainer.style.display = 'inline-block';
    const suchLabel = document.createElement('label');
    suchLabel.className = 'cockpit-label';
    suchLabel.textContent = 'Suchen';
    sucheContainer.appendChild(suchLabel);
    const suchInput = document.createElement('input');
    suchInput.className = 'cockpit-eingabe';
    suchInput.type = 'text';
    suchInput.placeholder = 'Titel oder Fach…';
    suchInput.value = this.searchTerm;
    suchInput.oninput = (e) => {
      this.searchTerm = (e.target as HTMLInputElement).value;
      this.renderUI();
    };
    sucheContainer.appendChild(suchInput);
    this.containerEl.appendChild(sucheContainer);

    // Aufgaben filtern & sortieren
    let gefiltert = aufgaben.filter((a) => {
      if (this.filterStatus !== 'alle' && a.status !== this.filterStatus) return false;
      const term = this.searchTerm.toLowerCase();
      const fach = fachMap.get(a.fachId);
      return (
        a.titel.toLowerCase().includes(term) ||
        (fach?.name.toLowerCase().includes(term) ?? false) ||
        (fach?.kurzName.toLowerCase().includes(term) ?? false)
      );
    });

    // Sortieren nach Fälligkeit (aufsteigend), erledigte ans Ende
    gefiltert.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'erledigt' ? 1 : -1;
      return a.faelligAm.localeCompare(b.faelligAm);
    });

    if (gefiltert.length === 0) {
      const leer = document.createElement('div');
      leer.className = 'cockpit-karte cockpit-flex cockpit-flex--zentriert';
      leer.style.padding = '3rem';
      leer.innerHTML = `<div style="text-align:center"><div style="font-size:3rem; margin-bottom:1rem;">✅</div><p style="color:var(--cockpit-farbe-text-sekundär)">Keine Aufgaben gefunden.</p></div>`;
      this.containerEl.appendChild(leer);
      return;
    }

    const heute = datumISO();

    const liste = document.createElement('div');
    liste.className = 'cockpit-liste';

    for (const a of gefiltert) {
      const fach = fachMap.get(a.fachId);
      const istÜberfällig = a.status === 'offen' && a.faelligAm < heute;
      const istHeute = a.faelligAm === heute;

      const item = document.createElement('div');
      item.className = 'cockpit-list-item';
      if (istÜberfällig) {
        item.classList.add('cockpit-list-item--ueberfaellig');
        item.style.borderLeft = '4px solid var(--cockpit-farbe-fehler)';
      } else if (istHeute) {
        item.style.borderLeft = '4px solid var(--cockpit-farbe-warnung)';
      }

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const typIcon = a.typ === 'abgabe' ? '📋' : '📝';
      const titel = document.createElement('div');
      titel.className = 'cockpit-list-item-titel';
      titel.textContent = `${typIcon} ${a.titel}`;
      inhalt.appendChild(titel);

      const subtitel = document.createElement('div');
      subtitel.className = 'cockpit-list-item-subtitel';
      subtitel.textContent = `${fach?.name ?? 'Unbekanntes Fach'} · fällig am ${a.faelligAm}`;
      inhalt.appendChild(subtitel);
      item.appendChild(inhalt);

      // Rechts: Priorität + Status + Aktionen
      const rechts = document.createElement('div');
      rechts.style.display = 'flex';
      rechts.style.alignItems = 'center';
      rechts.style.gap = '0.5rem';

      const prio = document.createElement('span');
      prio.className = `cockpit-badge cockpit-badge--prio-${a.prioritaet}`;
      prio.textContent = a.prioritaet.charAt(0).toUpperCase() + a.prioritaet.slice(1);
      rechts.appendChild(prio);

      const statusBtn = document.createElement('button');
      statusBtn.className = 'cockpit-button cockpit-button--geister';
      statusBtn.textContent = a.status === 'erledigt' ? '✓' : '○';
      statusBtn.style.fontSize = '1.2rem';
      statusBtn.style.padding = '0.25rem 0.6rem';
      statusBtn.style.minWidth = 'var(--cockpit-touch-ziel-min)';
      statusBtn.style.minHeight = 'var(--cockpit-touch-ziel-min)';
      statusBtn.onclick = async () => {
        await this.vault.schreibeJSON('tasks', {
          ...a,
          status: a.status === 'offen' ? 'erledigt' : 'offen',
          updatedAt: heuteISO(),
        } as Aufgabe);
        this.renderUI();
      };
      rechts.appendChild(statusBtn);

      const aktionen = document.createElement('div');
      aktionen.style.display = 'flex';
      aktionen.style.gap = '0.375rem';

      const btnBearbeiten = document.createElement('button');
      btnBearbeiten.className = 'cockpit-button cockpit-button--geister';
      btnBearbeiten.textContent = 'Bearbeiten';
      btnBearbeiten.style.fontSize = '0.8rem';
      btnBearbeiten.style.padding = '0.4rem 0.8rem';
      btnBearbeiten.onclick = () => this.oeffneFormular('bearbeiten', a);
      aktionen.appendChild(btnBearbeiten);

      const btnLoeschen = document.createElement('button');
      btnLoeschen.className = 'cockpit-button cockpit-button--geister';
      btnLoeschen.textContent = 'Löschen';
      btnLoeschen.style.fontSize = '0.8rem';
      btnLoeschen.style.padding = '0.4rem 0.8rem';
      btnLoeschen.style.color = 'var(--cockpit-farbe-fehler)';
      btnLoeschen.onclick = async () => {
        if (confirm(`Aufgabe "${a.titel}" wirklich löschen?`)) {
          await this.vault.loescheDatei(this.vault.dateiPfad('tasks', a.id));
          this.renderUI();
        }
      };
      aktionen.appendChild(btnLoeschen);

      rechts.appendChild(aktionen);
      item.appendChild(rechts);
      liste.appendChild(item);
    }

    this.containerEl.appendChild(liste);
  }

  private oeffneFormular(modus: 'neu' | 'bearbeiten', aufgabe?: Aufgabe): void {
    this.modus = 'formular';
    // einfaches Inline-Formular über den Container rendern
    this.renderFormular(modus, aufgabe);
  }

  private async renderFormular(modus: 'neu' | 'bearbeiten', aufgabe?: Aufgabe): Promise<void> {
    this.containerEl.empty();

    const istNeu = modus === 'neu';
    const a = aufgabe;

    const btnZurueck = document.createElement('button');
    btnZurueck.className = 'cockpit-button cockpit-button--geister';
    btnZurueck.textContent = '← Zurück';
    btnZurueck.onclick = () => {
      this.modus = 'liste';
      this.renderUI();
    };
    this.containerEl.appendChild(btnZurueck);

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = istNeu ? 'Neue Aufgabe anlegen' : 'Aufgabe bearbeiten';
    this.containerEl.appendChild(titel);

    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const aktiveFaecher = faecher.filter((f) => !f.archiviert);

    const formular = document.createElement('form');
    formular.className = 'cockpit-formular cockpit-mb-2';
    formular.id = 'cockpit-aufgabe-formular';

    // Fach
    const fachFeld = document.createElement('div');
    fachFeld.className = 'cockpit-feld';
    const fachLabel = document.createElement('label');
    fachLabel.className = 'cockpit-label';
    fachLabel.textContent = 'Fach';
    fachFeld.appendChild(fachLabel);
    const fachSelect = document.createElement('select');
    fachSelect.className = 'cockpit-select';
    for (const f of aktiveFaecher) {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `${f.kurzName} – ${f.name}`;
      if (a?.fachId === f.id) opt.selected = true;
      fachSelect.appendChild(opt);
    }
    fachFeld.appendChild(fachSelect);
    formular.appendChild(fachFeld);

    // Titel
    const titelFeld = document.createElement('div');
    titelFeld.className = 'cockpit-feld';
    const titelLabel = document.createElement('label');
    titelLabel.className = 'cockpit-label';
    titelLabel.textContent = 'Titel';
    titelFeld.appendChild(titelLabel);
    const titelInput = document.createElement('input');
    titelInput.className = 'cockpit-eingabe';
    titelInput.type = 'text';
    titelInput.placeholder = 'z. B. Mathe-Hausaufgabe: Analysis Blatt 3';
    titelInput.value = a?.titel ?? '';
    titelInput.required = true;
    titelFeld.appendChild(titelInput);
    formular.appendChild(titelFeld);

    // Typ
    const typFeld = document.createElement('div');
    typFeld.className = 'cockpit-feld';
    const typLabel = document.createElement('label');
    typLabel.className = 'cockpit-label';
    typLabel.textContent = 'Art';
    typFeld.appendChild(typLabel);
    const typSelect = document.createElement('select');
    typSelect.className = 'cockpit-select';
    const haOpt = document.createElement('option');
    haOpt.value = 'hausaufgabe';
    haOpt.textContent = 'Hausaufgabe';
    typSelect.appendChild(haOpt);
    const abOpt = document.createElement('option');
    abOpt.value = 'abgabe';
    abOpt.textContent = 'Abgabe (Klausur/Referat/etc.)';
    typSelect.appendChild(abOpt);
    typSelect.value = a?.typ ?? 'hausaufgabe';
    typFeld.appendChild(typSelect);
    formular.appendChild(typFeld);

    // Beschreibung
    const beschreibungFeld = document.createElement('div');
    beschreibungFeld.className = 'cockpit-feld';
    const beschreibungLabel = document.createElement('label');
    beschreibungLabel.className = 'cockpit-label';
    beschreibungLabel.textContent = 'Beschreibung';
    beschreibungFeld.appendChild(beschreibungLabel);
    const beschreibungInput = document.createElement('textarea');
    beschreibungInput.className = 'cockpit-textarea';
    beschreibungInput.placeholder = 'Was genau muss erledigt werden?';
    beschreibungInput.value = a?.beschreibung ?? '';
    beschreibungFeld.appendChild(beschreibungInput);
    formular.appendChild(beschreibungFeld);

    // Fällig am
    const faelligFeld = document.createElement('div');
    faelligFeld.className = 'cockpit-feld';
    const faelligLabel = document.createElement('label');
    faelligLabel.className = 'cockpit-label';
    faelligLabel.textContent = 'Fällig am';
    faelligFeld.appendChild(faelligLabel);
    const faelligInput = document.createElement('input');
    faelligInput.className = 'cockpit-eingabe';
    faelligInput.type = 'date';
    faelligInput.value = a?.faelligAm ?? heuteISO();
    faelligInput.required = true;
    faelligFeld.appendChild(faelligInput);
    formular.appendChild(faelligFeld);

    // Priorität
    const prioFeld = document.createElement('div');
    prioFeld.className = 'cockpit-feld';
    const prioLabel = document.createElement('label');
    prioLabel.className = 'cockpit-label';
    prioLabel.textContent = 'Priorität';
    prioFeld.appendChild(prioLabel);
    const prioSelect = document.createElement('select');
    prioSelect.className = 'cockpit-select';
    for (const p of ['niedrig', 'mittel', 'hoch'] as const) {
      const opt = document.createElement('option');
      opt.value = p;
      opt.textContent = p.charAt(0).toUpperCase() + p.slice(1);
      if (a?.prioritaet === p) opt.selected = true;
      prioSelect.appendChild(opt);
    }
    prioFeld.appendChild(prioSelect);
    formular.appendChild(prioFeld);

    // Aktionen
    const aktionen = document.createElement('div');
    aktionen.className = 'cockpit-button-gruppe';
    aktionen.style.marginTop = '1rem';

    const btnSpeichern = document.createElement('button');
    btnSpeichern.type = 'submit';
    btnSpeichern.className = 'cockpit-button cockpit-button--akzent';
    btnSpeichern.textContent = istNeu ? 'Aufgabe anlegen' : 'Änderungen speichern';
    aktionen.appendChild(btnSpeichern);

    if (!istNeu && a) {
      const btnLoeschen = document.createElement('button');
      btnLoeschen.type = 'button';
      btnLoeschen.className = 'cockpit-button cockpit-button--geister';
      btnLoeschen.textContent = 'Löschen';
      btnLoeschen.style.color = 'var(--cockpit-farbe-fehler)';
      btnLoeschen.onclick = async () => {
        if (confirm(`Aufgabe "${a.titel}" wirklich löschen?`)) {
          await this.vault.loescheDatei(this.vault.dateiPfad('tasks', a.id));
          this.modus = 'liste';
          this.renderUI();
        }
      };
      aktionen.appendChild(btnLoeschen);
    }

    formular.appendChild(aktionen);
    this.containerEl.appendChild(formular);

    formular.onsubmit = async (e) => {
      e.preventDefault();
      const fachId = fachSelect.value;
      const titelWert = titelInput.value.trim();
      const typ = typSelect.value as 'hausaufgabe' | 'abgabe';
      const beschreibung = beschreibungInput.value.trim() || undefined;
      const faelligAm = faelligInput.value;
      const prioritaet = prioSelect.value as 'niedrig' | 'mittel' | 'hoch';

      if (!fachId || !titelWert || !faelligAm) {
        alert('Bitte Fach, Titel und Fälligkeitsdatum angeben.');
        return;
      }

      const daten: Partial<Aufgabe> = {
        fachId,
        titel: titelWert,
        typ,
        beschreibung,
        faelligAm,
        prioritaet,
        status: a?.status ?? 'offen',
      };

      if (istNeu) {
        await this.vault.schreibeJSON('tasks', daten as Aufgabe);
      } else {
        await this.vault.schreibeJSON('tasks', {
          ...a,
          ...daten,
          updatedAt: heuteISO(),
        } as Aufgabe);
      }

      this.modus = 'liste';
      this.renderUI();
    };
  }
}
