import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO } from '../../core/ids';
import {
  berechneHJL,
  fachSchnitt,
  gesamtSchnitt,
  berechneBlockI,
  berechneBlockII,
  berechneAbiturPrognose,
  schlageBesteHJLVor,
  hochrechneBlockI,
  hatSonderformel,
} from '../../core/gso';
import { Note, Subject } from '../../models';

export const VIEW_NOTEN = 'noten-liste';

export type NotenModus = 'liste' | 'formular';

export interface NotenFormState {
  modus: 'neu' | 'bearbeiten';
  note?: Note;
}

export class NotenListeView extends CockpitView {
  private vault: OberstufenVault;
  private modus: NotenModus = 'liste';
  private formState: NotenFormState | null = null;
  private filterFachId = '';
  private filterHalbjahr = '';

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_NOTEN;
  }

  getDisplayText(): string {
    return 'Noten';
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
    titel.textContent = 'Noten';
    header.appendChild(titel);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnNeu = document.createElement('button');
    btnNeu.className = 'cockpit-button cockpit-button--akzent';
    btnNeu.textContent = '+ Note erfassen';
    btnNeu.onclick = () => this.oeffneFormular('neu');
    buttonGruppe.appendChild(btnNeu);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    // Daten laden
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const noten = await this.vault.listeOrdner<Note>('grades');

    // Filter: Fach
    const fachFilter = document.createElement('div');
    fachFilter.className = 'cockpit-feld';
    fachFilter.style.display = 'inline-block';
    fachFilter.style.verticalAlign = 'top';
    const fachLabel = document.createElement('label');
    fachLabel.className = 'cockpit-label';
    fachLabel.textContent = 'Fach';
    fachFilter.appendChild(fachLabel);
    const fachSelect = document.createElement('select');
    fachSelect.className = 'cockpit-select';
    fachSelect.style.minWidth = '200px';
    const alleOption = document.createElement('option');
    alleOption.value = '';
    alleOption.textContent = 'Alle Fächer';
    fachSelect.appendChild(alleOption);
    for (const fach of faecher.filter((f) => !f.archiviert)) {
      const opt = document.createElement('option');
      opt.value = fach.id;
      opt.textContent = `${fach.kurzName} – ${fach.name}`;
      if (fach.id === this.filterFachId) opt.selected = true;
      fachSelect.appendChild(opt);
    }
    fachSelect.onchange = (e) => {
      this.filterFachId = (e.target as HTMLSelectElement).value;
      this.renderUI();
    };
    fachFilter.appendChild(fachSelect);
    this.containerEl.appendChild(fachFilter);

    // Filter: Halbjahr
    const hjFilter = document.createElement('div');
    hjFilter.className = 'cockpit-feld';
    hjFilter.style.display = 'inline-block';
    hjFilter.style.verticalAlign = 'top';
    const hjLabel = document.createElement('label');
    hjLabel.className = 'cockpit-label';
    hjLabel.textContent = 'Halbjahr';
    hjFilter.appendChild(hjLabel);
    const hjSelect = document.createElement('select');
    hjSelect.className = 'cockpit-select';
    hjSelect.style.minWidth = '120px';
    const halbjahre: string[] = [];
    for (const n of noten) {
      if (!halbjahre.includes(n.halbjahr)) halbjahre.push(n.halbjahr);
    }
    halbjahre.sort();
    const alleHjOption = document.createElement('option');
    alleHjOption.value = '';
    alleHjOption.textContent = 'Alle';
    hjSelect.appendChild(alleHjOption);
    for (const hj of halbjahre) {
      const opt = document.createElement('option');
      opt.value = hj;
      opt.textContent = hj;
      if (hj === this.filterHalbjahr) opt.selected = true;
      hjSelect.appendChild(opt);
    }
    hjSelect.onchange = (e) => {
      this.filterHalbjahr = (e.target as HTMLSelectElement).value;
      this.renderUI();
    };
    hjFilter.appendChild(hjSelect);
    this.containerEl.appendChild(hjFilter);

    // Leer-Zustand
    if (noten.length === 0) {
      const leer = document.createElement('div');
      leer.className = 'cockpit-karte cockpit-flex cockpit-flex--zentriert';
      leer.style.padding = '3rem';
      leer.innerHTML = `
        <div style="text-align:center">
          <div style="font-size:3rem; margin-bottom:1rem;">📊</div>
          <p style="color:var(--cockpit-farbe-text-sekundär)">Noch keine Noten erfasst.</p>
        </div>
      `;
      this.containerEl.appendChild(leer);
      return;
    }

    // Noten filtern
    let gefiltert = noten.filter((n) => {
      if (this.filterFachId && n.fachId !== this.filterFachId) return false;
      if (this.filterHalbjahr && n.halbjahr !== this.filterHalbjahr) return false;
      return true;
    });

    // Nach Fach → Halbjahr gruppieren
    const nachFach = new Map<string, Note[]>();
    for (const n of gefiltert) {
      const liste = nachFach.get(n.fachId) ?? [];
      liste.push(n);
      nachFach.set(n.fachId, liste);
    }

    // Fach-Map für Lookup
    const fachMap = new Map<string, Subject>();
    for (const f of faecher) fachMap.set(f.id, f);

    // Container für HJL-Berechnungen
    const hjContainer = document.createElement('div');
    hjContainer.className = 'cockpit-mb-2';
    const hjTitel = document.createElement('h2');
    hjTitel.className = 'cockpit-titel';
    hjTitel.textContent = 'Halbjahresleistungen';
    hjContainer.appendChild(hjTitel);

    const halbjahreAlle: string[] = ['12/1', '12/2', '13/1', '13/2'];

    for (const [fachId, fachNoten] of nachFach) {
      const fach = fachMap.get(fachId);
      if (!fach) continue;

      const fachSection = document.createElement('div');
      fachSection.className = 'cockpit-karte';
      fachSection.style.padding = '1rem';
      fachSection.style.marginBottom = '1rem';
      fachSection.style.borderLeft = `4px solid ${fach.farbe}`;

      const fachHeader = document.createElement('div');
      fachHeader.style.display = 'flex';
      fachHeader.style.alignItems = 'center';
      fachHeader.style.gap = '0.75rem';
      fachHeader.style.marginBottom = '0.75rem';

      const farbeChip = document.createElement('div');
      farbeChip.className = 'cockpit-farb-chip';
      farbeChip.style.backgroundColor = fach.farbe;

      const fachName = document.createElement('div');
      fachName.style.flex = '1';
      const nameH3 = document.createElement('h3');
      nameH3.textContent = `${fach.name} (${fach.kurzName})`;
      nameH3.style.margin = '0';
      nameH3.style.fontSize = '1.1rem';
      const artSpan = document.createElement('span');
      artSpan.style.fontSize = '0.8rem';
      artSpan.style.color = 'var(--cockpit-farbe-text-sekundär)';
      artSpan.textContent = fach.art;
      fachName.appendChild(nameH3);
      fachName.appendChild(artSpan);

      fachHeader.appendChild(farbeChip);
      fachHeader.appendChild(fachName);
      fachSection.appendChild(fachHeader);

      // Pro Halbjahr HJL berechnen
      for (const hj of halbjahreAlle) {
        const hjNoten = fachNoten.filter((n) => n.halbjahr === hj);
        if (hjNoten.length === 0) continue;

        const istDeutsch = fach.flags.includes('deutsch');
        const istMathematik = fach.flags.includes('mathematik');

        const hjl = berechneHJL(
          hjNoten.map((n) => ({
            punkte: n.punkte,
            typ: n.typ,
            gewichtung: n.gewichtung,
          })),
          hj,
          fach.art,
          istDeutsch,
          istMathematik
        );

        const hjlRow = document.createElement('div');
        hjlRow.style.display = 'flex';
        hjlRow.style.alignItems = 'center';
        hjlRow.style.gap = '1rem';
        hjlRow.style.padding = '0.5rem 0';
        hjlRow.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';

        const hjLabel = document.createElement('span');
        hjLabel.style.minWidth = '60px';
        hjLabel.style.fontWeight = '600';
        hjLabel.textContent = hj;

        const hjlWert = document.createElement('span');
        hjlWert.style.fontSize = '1.5rem';
        hjlWert.style.fontWeight = '700';
        hjlWert.style.fontVariantNumeric = 'tabular-nums';
        if (hjl.vorlaufig) {
          hjlWert.textContent = 'vorläufig';
          hjlWert.style.color = 'var(--cockpit-farbe-text-sekundär)';
        } else if (hjl.warningNull) {
          hjlWert.textContent = '0 ⚠';
          hjlWert.style.color = 'var(--cockpit-farbe-fehler)';
        } else {
          hjlWert.textContent = String(hjl.finaleHjl ?? hjl.hjl ?? '–');
          hjlWert.style.color = hjl.finaleHjl !== null ? 'var(--cockpit-farbe-akzent)' : 'var(--cockpit-farbe-text-sekundär)';
        }

        const bemerkung = document.createElement('span');
        bemerkung.style.fontSize = '0.8rem';
        bemerkung.style.color = 'var(--cockpit-farbe-text-sekundär)';
        bemerkung.textContent = hjl.bemerkung;

        hjlRow.appendChild(hjLabel);
        hjlRow.appendChild(hjlWert);
        hjlRow.appendChild(bemerkung);
        fachSection.appendChild(hjlRow);
      }

      hjContainer.appendChild(fachSection);
    }

    this.containerEl.appendChild(hjContainer);

    // Gesamtschnitt
    const alleHjl: (number | null)[] = [];
    for (const [fachId, fachNoten] of nachFach) {
      const fach = fachMap.get(fachId);
      if (!fach) continue;
      for (const hj of halbjahreAlle) {
        const hjNoten = fachNoten.filter((n) => n.halbjahr === hj);
        if (hjNoten.length === 0) continue;
        const istDeutsch = fach.flags.includes('deutsch');
        const istMathematik = fach.flags.includes('mathematik');
        const hjl = berechneHJL(
          hjNoten.map((n) => ({ punkte: n.punkte, typ: n.typ, gewichtung: n.gewichtung })),
          hj,
          fach.art,
          istDeutsch,
          istMathematik
        );
        alleHjl.push(hjl.finaleHjl ?? hjl.hjl);
      }
    }
    const gs = gesamtSchnitt(alleHjl);

    const schnittBox = document.createElement('div');
    schnittBox.className = 'cockpit-karte';
    schnittBox.style.padding = '1.5rem';
    schnittBox.style.marginTop = '1rem';
    schnittBox.innerHTML = `
      <div class="cockpit-label">Gesamtschnitt (alle erfassten HJL)</div>
      <div style="font-size:2rem; font-weight:700; color:var(--cockpit-farbe-akzent); font-variant-numeric:tabular-nums;">
        ${gs.wert !== null ? gs.wert.toFixed(2) : '–'}
        ${gs.anzahl > 0 ? ` (${gs.anzahl} HJL)` : ''}
      </div>
    `;
    this.containerEl.appendChild(schnittBox);

    // Notenliste (einzelne Noten)
    const notenSection = document.createElement('div');
    notenSection.className = 'cockpit-mt-2';
    const notenTitel = document.createElement('h2');
    notenTitel.className = 'cockpit-titel';
    notenTitel.textContent = 'Einzelnoten';
    notenSection.appendChild(notenTitel);

    const liste = document.createElement('div');
    liste.className = 'cockpit-liste';

    // Sortieren nach Datum absteigend
    gefiltert.sort((a, b) => b.datum.localeCompare(a.datum));

    for (const n of gefiltert) {
      const fach = fachMap.get(n.fachId);
      const item = document.createElement('div');
      item.className = 'cockpit-list-item';

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const titel = document.createElement('div');
      titel.className = 'cockpit-list-item-titel';
      titel.textContent = `${n.typ === 'schulaufgabe' ? '📝 ' : '📋 '}${fach?.name ?? 'Unbekannt'} – ${n.datum}`;

      const subtitel = document.createElement('div');
      subtitel.className = 'cockpit-list-item-subtitel';
      subtitel.textContent = `${n.punkte} Punkte ${n.typ === 'klein' ? `(${n.unterTyp})` : ''} · Gewichtung ${n.gewichtung}`;

      inhalt.appendChild(titel);
      inhalt.appendChild(subtitel);
      item.appendChild(inhalt);

      const aktionen = document.createElement('div');
      aktionen.style.display = 'flex';
      aktionen.style.gap = '0.5rem';

      const btnBearbeiten = document.createElement('button');
      btnBearbeiten.className = 'cockpit-button cockpit-button--geister';
      btnBearbeiten.textContent = 'Bearbeiten';
      btnBearbeiten.style.fontSize = '0.85rem';
      btnBearbeiten.style.padding = '0.5rem 1rem';
      btnBearbeiten.onclick = () => this.oeffneFormular('bearbeiten', n);
      aktionen.appendChild(btnBearbeiten);

      const btnLoeschen = document.createElement('button');
      btnLoeschen.className = 'cockpit-button cockpit-button--geister';
      btnLoeschen.textContent = 'Löschen';
      btnLoeschen.style.fontSize = '0.85rem';
      btnLoeschen.style.padding = '0.5rem 1rem';
      btnLoeschen.style.color = 'var(--cockpit-farbe-fehler)';
      btnLoeschen.onclick = async () => {
        if (confirm(`Note vom ${n.datum} wirklich löschen?`)) {
          await this.vault.loescheDatei(this.vault.dateiPfad('grades', n.id));
          this.renderUI();
        }
      };
      aktionen.appendChild(btnLoeschen);

      item.appendChild(aktionen);
      liste.appendChild(item);
    }

    notenSection.appendChild(liste);
    this.containerEl.appendChild(notenSection);

    // Abitur-Prognose Vorschau
    const prognoseBox = document.createElement('div');
    prognoseBox.className = 'cockpit-karte cockpit-mt-2';
    prognoseBox.style.padding = '1.5rem';
    const progTitel = document.createElement('h2');
    progTitel.className = 'cockpit-titel';
    progTitel.textContent = 'Abitur-Prognose (Vorschau)';
    prognoseBox.appendChild(progTitel);

    const progText = document.createElement('p');
    progText.style.color = 'var(--cockpit-farbe-text-sekundär)';
    progText.style.fontSize = '0.9rem';
    progText.textContent = 'Unverbindliche Schätzung. Vollständige Prognose im Menü „Abitur“.';
    prognoseBox.appendChild(progText);

    // Einfache Block-I Berechnung aus allen nicht-archivierten Fächern
    const alleNichtArchiviert = faecher.filter((f) => !f.archiviert);
    const alleHjlListe: number[] = [];
    for (const fach of alleNichtArchiviert) {
      for (const hj of halbjahreAlle) {
        const hjNoten = noten.filter((n) => n.fachId === fach.id && n.halbjahr === hj);
        if (hjNoten.length === 0) continue;
        const istDeutsch = fach.flags.includes('deutsch');
        const istMathematik = fach.flags.includes('mathematik');
        const hjl = berechneHJL(
          hjNoten.map((n) => ({ punkte: n.punkte, typ: n.typ, gewichtung: n.gewichtung })),
          hj,
          fach.art,
          istDeutsch,
          istMathematik
        );
        if (hjl.finaleHjl !== null) alleHjlListe.push(hjl.finaleHjl);
        else if (hjl.hjl !== null) alleHjlListe.push(hjl.hjl);
      }
    }

    if (alleHjlListe.length > 0) {
      const beste40 = schlageBesteHJLVor(alleHjlListe);
      const blockI = berechneBlockI(beste40, null, null);
      const hochrechnung = hochrechneBlockI(alleHjlListe);

      const info = document.createElement('div');
      info.style.display = 'grid';
      info.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
      info.style.gap = '1rem';
      info.style.marginTop = '1rem';

      const karte = (label: string, wert: string) => {
        const k = document.createElement('div');
        k.style.background = 'rgba(255,255,255,0.03)';
        k.style.border = '1px solid var(--cockpit-farbe-rand)';
        k.style.borderRadius = '8px';
        k.style.padding = '1rem';
        const l = document.createElement('div');
        l.style.fontSize = '0.8rem';
        l.style.color = 'var(--cockpit-farbe-text-sekundär)';
        l.textContent = label;
        const w = document.createElement('div');
        w.style.fontSize = '1.5rem';
        w.style.fontWeight = '700';
        w.style.color = 'var(--cockpit-farbe-akzent)';
        w.textContent = wert;
        k.appendChild(l);
        k.appendChild(w);
        return k;
      };

      info.appendChild(karte('Erfasste HJL', String(alleHjlListe.length)));
      info.appendChild(karte('Beste 40 (Block I)', blockI.punkte.toFixed(0) + ' / 600'));
      info.appendChild(karte('Hochrechnung Ø × 40', hochrechnung.wert.toFixed(0) + ' / 600'));

      prognoseBox.appendChild(info);
    } else {
      const leer = document.createElement('p');
      leer.style.color = 'var(--cockpit-farbe-text-sekundär)';
      leer.textContent = 'Noch keine HJL für die Prognose erfasst.';
      prognoseBox.appendChild(leer);
    }

    this.containerEl.appendChild(prognoseBox);

    // Sonderformel-Hinweis
    const sonderformelFaecher = alleNichtArchiviert.filter((f) => hatSonderformel(f.art, f.name));
    if (sonderformelFaecher.length > 0) {
      const warn = document.createElement('div');
      warn.style.background = 'rgba(245, 158, 11, 0.1)';
      warn.style.border = '1px solid rgba(245, 158, 11, 0.3)';
      warn.style.borderRadius = '8px';
      warn.style.padding = '1rem';
      warn.style.marginTop = '1rem';
      warn.style.color = 'var(--cockpit-farbe-warnung)';
      warn.style.fontSize = '0.9rem';
      warn.innerHTML = `<strong>⚠ Sonderformel § 29 GSO:</strong> Für ${sonderformelFaecher.map((f) => f.name).join(', ')} kann eine Sonderformel gelten. Die exakte Berechnung ist noch nicht implementiert – bitte HJL manuell überschreiben.`;
      this.containerEl.appendChild(warn);
    }
  }

  private oeffneFormular(modus: 'neu' | 'bearbeiten', note?: Note): void {
    this.modus = 'formular';
    this.formState = { modus, note: modus === 'bearbeiten' ? note : undefined };
    this.renderFormular();
  }

  private async renderFormular(): Promise<void> {
    this.containerEl.empty();

    const note = this.formState?.note;
    const istNeu = this.formState?.modus === 'neu';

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
    titel.textContent = istNeu ? 'Neue Note erfassen' : 'Note bearbeiten';
    this.containerEl.appendChild(titel);

    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const aktiveFaecher = faecher.filter((f) => !f.archiviert);

    const formular = document.createElement('form');
    formular.className = 'cockpit-formular cockpit-mb-2';
    formular.id = 'cockpit-noten-formular';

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
      if (note?.fachId === f.id) opt.selected = true;
      fachSelect.appendChild(opt);
    }
    fachFeld.appendChild(fachSelect);
    formular.appendChild(fachFeld);

    // Halbjahr
    const hjFeld = document.createElement('div');
    hjFeld.className = 'cockpit-feld';
    const hjLabel = document.createElement('label');
    hjLabel.className = 'cockpit-label';
    hjLabel.textContent = 'Halbjahr';
    hjFeld.appendChild(hjLabel);
    const hjSelect = document.createElement('select');
    hjSelect.className = 'cockpit-select';
    for (const hj of ['12/1', '12/2', '13/1', '13/2']) {
      const opt = document.createElement('option');
      opt.value = hj;
      opt.textContent = hj;
      if (note?.halbjahr === hj) opt.selected = true;
      hjSelect.appendChild(opt);
    }
    hjFeld.appendChild(hjSelect);
    formular.appendChild(hjFeld);

    // Typ
    const typFeld = document.createElement('div');
    typFeld.className = 'cockpit-feld';
    const typLabel = document.createElement('label');
    typLabel.className = 'cockpit-label';
    typLabel.textContent = 'Art';
    typFeld.appendChild(typLabel);
    const typSelect = document.createElement('select');
    typSelect.className = 'cockpit-select';
    const saOpt = document.createElement('option');
    saOpt.value = 'schulaufgabe';
    saOpt.textContent = 'Schulaufgabe (groß)';
    typSelect.appendChild(saOpt);
    const kleinOpt = document.createElement('option');
    kleinOpt.value = 'klein';
    kleinOpt.textContent = 'Kleiner Leistungsnachweis';
    typSelect.appendChild(kleinOpt);
    typSelect.value = note?.typ ?? 'schulaufgabe';
    typSelect.onchange = () => {
      const istKlein = typSelect.value === 'klein';
      unterTypFeld.style.display = istKlein ? 'block' : 'none';
      saGewichtungFeld.style.display = istKlein ? 'none' : 'block';
    };
    typFeld.appendChild(typSelect);
    formular.appendChild(typFeld);

    // Untertyp (nur klein)
    const unterTypFeld = document.createElement('div');
    unterTypFeld.className = 'cockpit-feld';
    unterTypFeld.style.display = note?.typ === 'klein' ? 'block' : 'none';
    const unterTypLabel = document.createElement('label');
    unterTypLabel.className = 'cockpit-label';
    unterTypLabel.textContent = 'Untertyp';
    unterTypFeld.appendChild(unterTypLabel);
    const unterTypSelect = document.createElement('select');
    unterTypSelect.className = 'cockpit-select';
    for (const ut of ['mundlich', 'schriftlich', 'praktisch']) {
      const opt = document.createElement('option');
      opt.value = ut;
      opt.textContent = ut.charAt(0).toUpperCase() + ut.slice(1);
      if (note?.unterTyp === ut) opt.selected = true;
      unterTypSelect.appendChild(opt);
    }
    unterTypFeld.appendChild(unterTypSelect);
    formular.appendChild(unterTypFeld);

    // Punkte
    const punkteFeld = document.createElement('div');
    punkteFeld.className = 'cockpit-feld';
    const punkteLabel = document.createElement('label');
    punkteLabel.className = 'cockpit-label';
    punkteLabel.textContent = 'Punkte (0–15)';
    punkteFeld.appendChild(punkteLabel);
    const punkteInput = document.createElement('input');
    punkteInput.className = 'cockpit-eingabe';
    punkteInput.type = 'number';
    punkteInput.min = '0';
    punkteInput.max = '15';
    punkteInput.value = String(note?.punkte ?? '');
    punkteInput.required = true;
    punkteFeld.appendChild(punkteInput);
    formular.appendChild(punkteFeld);

    // Datum
    const datumFeld = document.createElement('div');
    datumFeld.className = 'cockpit-feld';
    const datumLabel = document.createElement('label');
    datumLabel.className = 'cockpit-label';
    datumLabel.textContent = 'Datum';
    datumFeld.appendChild(datumLabel);
    const datumInput = document.createElement('input');
    datumInput.className = 'cockpit-eingabe';
    datumInput.type = 'date';
    datumInput.value = note?.datum ?? new Date().toISOString().split('T')[0];
    datumInput.required = true;
    datumFeld.appendChild(datumInput);
    formular.appendChild(datumFeld);

    // Gewichtung (nur klein)
    const saGewichtungFeld = document.createElement('div');
    saGewichtungFeld.className = 'cockpit-feld';
    saGewichtungFeld.style.display = note?.typ !== 'klein' ? 'block' : 'none';
    const gewLabel = document.createElement('label');
    gewLabel.className = 'cockpit-label';
    gewLabel.textContent = 'Gewichtung (Standard 1)';
    saGewichtungFeld.appendChild(gewLabel);
    const gewInput = document.createElement('input');
    gewInput.className = 'cockpit-eingabe';
    gewInput.type = 'number';
    gewInput.min = '0.1';
    gewInput.step = '0.1';
    gewInput.value = String(note?.gewichtung ?? 1);
    saGewichtungFeld.appendChild(gewInput);
    formular.appendChild(saGewichtungFeld);

    // HJL Override
    const overrideFeld = document.createElement('div');
    overrideFeld.className = 'cockpit-feld';
    const overrideLabel = document.createElement('label');
    overrideLabel.className = 'cockpit-label';
    overrideLabel.textContent = 'HJL manuell überschreiben (optional)';
    overrideFeld.appendChild(overrideLabel);
    const overrideInput = document.createElement('input');
    overrideInput.className = 'cockpit-eingabe';
    overrideInput.type = 'number';
    overrideInput.min = '0';
    overrideInput.max = '15';
    overrideInput.value = note?.hjlOverride !== null ? String(note.hjlOverride) : '';
    overrideFeld.appendChild(overrideInput);
    formular.appendChild(overrideFeld);

    // Aktionen
    const aktionen = document.createElement('div');
    aktionen.className = 'cockpit-button-gruppe';
    aktionen.style.marginTop = '1rem';

    const btnSpeichern = document.createElement('button');
    btnSpeichern.type = 'submit';
    btnSpeichern.className = 'cockpit-button cockpit-button--akzent';
    btnSpeichern.textContent = istNeu ? 'Note speichern' : 'Änderungen speichern';
    aktionen.appendChild(btnSpeichern);

    if (!istNeu && note) {
      const btnLoeschen = document.createElement('button');
      btnLoeschen.type = 'button';
      btnLoeschen.className = 'cockpit-button cockpit-button--geister';
      btnLoeschen.textContent = 'Löschen';
      btnLoeschen.style.color = 'var(--cockpit-farbe-fehler)';
      btnLoeschen.onclick = async () => {
        if (confirm(`Note vom ${note.datum} wirklich löschen?`)) {
          await this.vault.loescheDatei(this.vault.dateiPfad('grades', note.id));
          this.modus = 'liste';
          this.formState = null;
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
      const halbjahr = hjSelect.value;
      const typ = typSelect.value as 'schulaufgabe' | 'klein';
      const unterTyp = unterTypSelect.value as 'mundlich' | 'schriftlich' | 'praktisch';
      const punkte = parseInt(punkteInput.value, 10);
      const datum = datumInput.value;
      const gewichtung = parseFloat(gewInput.value) || 1;
      const overrideStr = overrideInput.value.trim();
      const override = overrideStr ? parseInt(overrideStr, 10) : null;

      if (!fachId || !halbjahr || isNaN(punkte) || punkte < 0 || punkte > 15 || !datum) {
        alert('Bitte alle Pflichtfelder korrekt ausfüllen.');
        return;
      }

      const daten: Partial<Note> = {
        fachId,
        halbjahr,
        typ,
        unterTyp: typ === 'klein' ? unterTyp : 'schriftlich',
        punkte,
        gewichtung,
        datum,
        hjlOverride: override,
      };

      if (istNeu) {
        await this.vault.schreibeJSON('grades', daten as Note);
      } else {
        await this.vault.schreibeJSON('grades', {
          ...note,
          ...daten,
          updatedAt: heuteISO(),
        } as Note);
      }

      this.modus = 'liste';
      this.formState = null;
      this.renderUI();
    };
  }
}
