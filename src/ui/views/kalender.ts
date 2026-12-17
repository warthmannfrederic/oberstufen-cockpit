import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO, datumISO } from '../../core/ids';
import {
  KalenderTermin,
  ferienFuerSchuljahr,
  istUnterrichtsfrei,
} from '../../core/ferien';
import { Subject } from '../../models';

export const VIEW_KALENDER = 'kalender';

export type KalenderAnsicht = 'monat' | 'woche' | 'liste';

export class KalenderView extends CockpitView {
  private vault: OberstufenVault;
  private ansicht: KalenderAnsicht = 'monat';
  private heute: Date = new Date();
  private anzeigeMonat: number = new Date().getMonth(); // 0-11
  private anzeigeJahr: number = new Date().getFullYear();
  private anzeigeWocheStart: Date = new Date();

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
    this.setzeWocheStart();
  }

  getViewType(): string {
    return VIEW_KALENDER;
  }

  getDisplayText(): string {
    return 'Kalender';
  }

  private setzeWocheStart(): void {
    const d = new Date(this.heute);
    const tag = d.getDay(); // 0=So, 1=Mo ...
    const montag = d.getDate() - tag + (tag === 0 ? -6 : 1);
    this.anzeigeWocheStart = new Date(d.setDate(montag));
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    const termine = await this.vault.listeOrdner<KalenderTermin>('calendar');
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const fachMap = new Map<string, Subject>();
    for (const f of faecher) fachMap.set(f.id, f);

    const schuljahr = this.ermittleSchuljahr();

    // Header
    const header = document.createElement('div');
    header.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';
    header.style.flexWrap = 'wrap';
    header.style.gap = '1rem';
    header.style.alignItems = 'center';

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Kalender';
    header.appendChild(titel);

    // Ansichtstasten
    const ansichtGruppe = document.createElement('div');
    ansichtGruppe.style.display = 'flex';
    ansichtGruppe.style.gap = '0.5rem';
    ansichtGruppe.style.border = '1px solid var(--cockpit-farbe-rand)';
    ansichtGruppe.style.borderRadius = 'var(--cockpit-radius-button)';
    ansichtGruppe.style.overflow = 'hidden';
    ansichtGruppe.style.background = 'var(--cockpit-farbe-oberfläche)';

    const btnMonat = document.createElement('button');
    btnMonat.className = `cockpit-button ${this.ansicht === 'monat' ? 'cockpit-button--akzent' : ''}`;
    btnMonat.style.fontSize = '0.85rem';
    btnMonat.style.padding = '0.5rem 0.75rem';
    btnMonat.textContent = 'Monat';
    btnMonat.onclick = () => { this.ansicht = 'monat'; this.renderUI(); };
    ansichtGruppe.appendChild(btnMonat);

    const btnWoche = document.createElement('button');
    btnWoche.className = `cockpit-button ${this.ansicht === 'woche' ? 'cockpit-button--akzent' : ''}`;
    btnWoche.style.fontSize = '0.85rem';
    btnWoche.style.padding = '0.5rem 0.75rem';
    btnWoche.textContent = 'Woche';
    btnWoche.onclick = () => { this.ansicht = 'woche'; this.renderUI(); };
    ansichtGruppe.appendChild(btnWoche);

    const btnListe = document.createElement('button');
    btnListe.className = `cockpit-button ${this.ansicht === 'liste' ? 'cockpit-button--akzent' : ''}`;
    btnListe.style.fontSize = '0.85rem';
    btnListe.style.padding = '0.5rem 0.75rem';
    btnListe.textContent = 'Liste';
    btnListe.onclick = () => { this.ansicht = 'liste'; this.renderUI(); };
    ansichtGruppe.appendChild(btnListe);

    header.appendChild(ansichtGruppe);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnHeute = document.createElement('button');
    btnHeute.className = 'cockpit-button cockpit-button--geister';
    btnHeute.textContent = 'Heute';
    btnHeute.onclick = () => {
      this.heute = new Date();
      this.anzeigeMonat = this.heute.getMonth();
      this.anzeigeJahr = this.heute.getFullYear();
      this.setzeWocheStart();
      this.renderUI();
    };
    buttonGruppe.appendChild(btnHeute);

    const btnNeu = document.createElement('button');
    btnNeu.className = 'cockpit-button cockpit-button--akzent';
    btnNeu.textContent = '+ Termin';
    btnNeu.onclick = () => this.oeffneTerminFormular();
    buttonGruppe.appendChild(btnNeu);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    // Navigation je nach Ansicht
    if (this.ansicht === 'monat') {
      this.renderMonatsNavigation();
    } else if (this.ansicht === 'woche') {
      this.renderWochenNavigation();
    }

    // Inhalt
    if (this.ansicht === 'monat') {
      this.renderMonatsansicht(termine, schuljahr, fachMap);
    } else if (this.ansicht === 'woche') {
      this.renderWochenansicht(termine, schuljahr, fachMap);
    } else {
      this.renderListenansicht(termine, schuljahr, fachMap);
    }

    // Ferien-Banner für Heute
    const ferien = ferienFuerSchuljahr(schuljahr);
    const heuteStr = datumISO(this.heute);
    const fHeute = ferien.find((f) => {
      const s = new Date(f.start + 'T00:00:00');
      const e = new Date(f.ende + 'T00:00:00');
      e.setDate(e.getDate() + 1);
      const d = new Date(heuteStr + 'T00:00:00');
      return d >= s && d < e;
    });
    if (fHeute) {
      const banner = document.createElement('div');
      banner.className = 'cockpit-karte';
      banner.style.background = 'rgba(245, 158, 11, 0.1)';
      banner.style.border = '1px solid rgba(245, 158, 11, 0.3)';
      banner.style.borderRadius = 'var(--cockpit-radius-karte)';
      banner.style.padding = '1rem';
      banner.style.marginTop = '1rem';
      banner.style.color = 'var(--cockpit-farbe-warnung)';
      banner.innerHTML = `<strong>Heute ist unterrichtsfrei:</strong> ${fHeute.label}`;
      this.containerEl.appendChild(banner);
    }
  }

  private ermittleSchuljahr(): string {
    const m = this.anzeigeMonat + 1;
    const j = this.anzeigeJahr;
    if (m >= 9) return `${j}/${j + 1}`;
    return `${j - 1}/${j}`;
  }

  private renderMonatsNavigation(): void {
    const nav = document.createElement('div');
    nav.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';

    const btnZurück = document.createElement('button');
    btnZurück.className = 'cockpit-button cockpit-button--geister';
    btnZurück.textContent = '←';
    btnZurück.onclick = () => {
      this.anzeigeMonat--;
      if (this.anzeigeMonat < 0) {
        this.anzeigeMonat = 11;
        this.anzeigeJahr--;
      }
      this.renderUI();
    };
    nav.appendChild(btnZurück);

    const monatsnamen = [
      'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
      'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
    ];
    const monatLabel = document.createElement('div');
    monatLabel.style.fontSize = '1.25rem';
    monatLabel.style.fontWeight = '700';
    monatLabel.style.color = 'var(--cockpit-farbe-text)';
    monatLabel.textContent = `${monatsnamen[this.anzeigeMonat]} ${this.anzeigeJahr}`;
    nav.appendChild(monatLabel);

    const btnVor = document.createElement('button');
    btnVor.className = 'cockpit-button cockpit-button--geister';
    btnVor.textContent = '→';
    btnVor.onclick = () => {
      this.anzeigeMonat++;
      if (this.anzeigeMonat > 11) {
        this.anzeigeMonat = 0;
        this.anzeigeJahr++;
      }
      this.renderUI();
    };
    nav.appendChild(btnVor);

    this.containerEl.appendChild(nav);
  }

  private renderWochenNavigation(): void {
    const nav = document.createElement('div');
    nav.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';

    const btnZurück = document.createElement('button');
    btnZurück.className = 'cockpit-button cockpit-button--geister';
    btnZurück.textContent = '←';
    btnZurück.onclick = () => {
      this.anzeigeWocheStart.setDate(this.anzeigeWocheStart.getDate() - 7);
      this.renderUI();
    };
    nav.appendChild(btnZurück);

    const wochenLabel = document.createElement('div');
    wochenLabel.style.fontSize = '1.25rem';
    wochenLabel.style.fontWeight = '700';
    wochenLabel.style.color = 'var(--cockpit-farbe-text)';
    const ende = new Date(this.anzeigeWocheStart);
    ende.setDate(ende.getDate() + 4);
    wochenLabel.textContent = `KW ${this.kalenderwoche(this.anzeigeWocheStart)} · ${datumISO(this.anzeigeWocheStart)} – ${datumISO(ende)}`;
    nav.appendChild(wochenLabel);

    const btnVor = document.createElement('button');
    btnVor.className = 'cockpit-button cockpit-button--geister';
    btnVor.textContent = '→';
    btnVor.onclick = () => {
      this.anzeigeWocheStart.setDate(this.anzeigeWocheStart.getDate() + 7);
      this.renderUI();
    };
    nav.appendChild(btnVor);

    this.containerEl.appendChild(nav);
  }

  private kalenderwoche(d: Date): number {
    const kopie = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const tag = kopie.getUTCDay() || 7;
    kopie.setUTCDate(kopie.getUTCDate() + 4 - tag);
    const jahrStart = new Date(Date.UTC(kopie.getUTCFullYear(), 0, 1));
    return Math.ceil(((kopie.getTime() - jahrStart.getTime()) / 86400000 + 1) / 7);
  }

  private renderMonatsansicht(
    termine: KalenderTermin[],
    schuljahr: string,
    fachMap: Map<string, Subject>
  ): void {
    const erstes = new Date(this.anzeigeJahr, this.anzeigeMonat, 1);
    const letzter = new Date(this.anzeigeJahr, this.anzeigeMonat + 1, 0);
    const startTag = erstes.getDay(); // 0=So
    const tageImMonat = letzter.getDate();

    const raster = document.createElement('div');
    raster.className = 'cockpit-monats-raster';
    raster.style.display = 'grid';
    raster.style.gridTemplateColumns = 'repeat(7, 1fr)';
    raster.style.gap = '0.25rem';

    const wochentage = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    for (const wt of wochentage) {
      const zelle = document.createElement('div');
      zelle.style.background = 'rgba(255,255,255,0.03)';
      zelle.style.padding = '0.5rem';
      zelle.style.textAlign = 'center';
      zelle.style.fontSize = '0.8rem';
      zelle.style.fontWeight = '700';
      zelle.style.color = 'var(--cockpit-farbe-text-sekundär)';
      zelle.textContent = wt;
      raster.appendChild(zelle);
    }

    // Leerzellen vor dem 1.
    for (let i = 0; i < startTag; i++) {
      const leer = document.createElement('div');
      leer.style.padding = '0.5rem';
      leer.style.minHeight = '100px';
      raster.appendChild(leer);
    }

    // Tage
    for (let tag = 1; tag <= tageImMonat; tag++) {
      const dateStr = `${this.anzeigeJahr}-${String(this.anzeigeMonat + 1).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
      const d = new Date(dateStr + 'T00:00:00');
      const istHeute = datumISO(d) === datumISO(new Date());
      const unterrichtsfrei = istUnterrichtsfrei(dateStr, schuljahr);

      const tagTage = termine.filter((t) => {
        const tStart = new Date(t.start).toISOString().split('T')[0];
        const tEnde = new Date(t.ende).toISOString().split('T')[0];
        return tStart === dateStr || tEnde === dateStr;
      });

      const zelle = document.createElement('div');
      zelle.style.background = unterrichtsfrei
        ? 'rgba(245, 158, 11, 0.1)'
        : istHeute
        ? 'rgba(0, 212, 255, 0.1)'
        : 'rgba(255,255,255,0.02)';
      zelle.style.border = unterrichtsfrei
        ? '1px solid rgba(245, 158, 11, 0.3)'
        : istHeute
        ? '1px solid var(--cockpit-farbe-akzent)'
        : '1px solid var(--cockpit-farbe-rand)';
      zelle.style.borderRadius = 'var(--cockpit-radius-button)';
      zelle.style.padding = '0.5rem';
      zelle.style.minHeight = '110px';
      zelle.style.display = 'flex';
      zelle.style.flexDirection = 'column';
      zelle.style.gap = '0.25rem';
      zelle.style.cursor = 'pointer';
      zelle.style.minHeight = 'var(--cockpit-touch-ziel-min)';

      const tagLabel = document.createElement('div');
      tagLabel.style.fontSize = '0.85rem';
      tagLabel.style.fontWeight = '700';
      tagLabel.style.color = istHeute ? 'var(--cockpit-farbe-akzent)' : 'var(--cockpit-farbe-text)';
      tagLabel.textContent = String(tag);
      zelle.appendChild(tagLabel);

      if (unterrichtsfrei) {
        const frei = document.createElement('div');
        frei.style.fontSize = '0.7rem';
        frei.style.color = 'var(--cockpit-farbe-warnung)';
        frei.textContent = 'frei';
        zelle.appendChild(frei);
      }

      // Termine anzeigen (max 3)
      const zeigeTermine = tagTage.slice(0, 3);
      for (const t of zeigeTermine) {
        const terminDiv = document.createElement('div');
        terminDiv.style.background = t.farbe || 'var(--cockpit-farbe-oberfläche)';
        terminDiv.style.color = t.farbe ? '#001a26' : 'var(--cockpit-farbe-text)';
        terminDiv.style.fontSize = '0.7rem';
        terminDiv.style.fontWeight = '600';
        terminDiv.style.padding = '0.125rem 0.4rem';
        terminDiv.style.borderRadius = '4px';
        terminDiv.textContent = t.titel;
        zelle.appendChild(terminDiv);
      }

      if (tagTage.length > 3) {
        const mehr = document.createElement('div');
        mehr.style.fontSize = '0.7rem';
        mehr.style.color = 'var(--cockpit-farbe-text-sekundär)';
        mehr.textContent = `+${tagTage.length - 3}`;
        zelle.appendChild(mehr);
      }

      zelle.onclick = () => {
        this.oeffneTerminFormular(dateStr);
      };

      raster.appendChild(zelle);
    }

    this.containerEl.appendChild(raster);

    // Hinweis für Ferien im Monat
    const ferienImMonat = ferienFuerSchuljahr(schuljahr).filter((f) => {
      const fs = new Date(f.start + 'T00:00:00');
      return fs.getMonth() === this.anzeigeMonat && fs.getFullYear() === this.anzeigeJahr;
    });
    if (ferienImMonat.length > 0) {
      const hinweis = document.createElement('div');
      hinweis.style.marginTop = '1rem';
      hinweis.style.fontSize = '0.85rem';
      hinweis.style.color = 'var(--cockpit-farbe-text-sekundär)';
      hinweis.innerHTML = `<strong>Ferien/Feiertage im Monat:</strong> ${ferienImMonat.map((f) => f.label).join(', ')}`;
      this.containerEl.appendChild(hinweis);
    }
  }

  private renderWochenansicht(
    termine: KalenderTermin[],
    schuljahr: string,
    fachMap: Map<string, Subject>
  ): void {
    const tage: Date[] = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(this.anzeigeWocheStart);
      d.setDate(d.getDate() + i);
      tage.push(d);
    }

    const raster = document.createElement('div');
    raster.className = 'cockpit-wochen-raster';
    raster.style.display = 'grid';
    raster.style.gridTemplateColumns = '80px repeat(5, 1fr)';
    raster.style.gap = '0.25rem';
    raster.style.border = '1px solid var(--cockpit-farbe-rand)';
    raster.style.borderRadius = 'var(--cockpit-radius-karte)';
    raster.style.overflow = 'hidden';

    // Kopfzeile
    const leereZelle = document.createElement('div');
    leereZelle.style.background = 'var(--cockpit-farbe-oberfläche)';
    leereZelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
    leereZelle.style.padding = '0.5rem';
    raster.appendChild(leereZelle);

    for (const d of tage) {
      const tagName = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()];
      const istHeute = datumISO(d) === datumISO(new Date());
      const zelle = document.createElement('div');
      zelle.style.background = 'var(--cockpit-farbe-oberfläche)';
      zelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
      zelle.style.padding = '0.5rem';
      zelle.style.textAlign = 'center';
      zelle.style.fontWeight = '700';
      zelle.style.color = istHeute ? 'var(--cockpit-farbe-akzent)' : 'var(--cockpit-farbe-text)';
      zelle.textContent = `${tagName} ${datumISO(d)}`;
      raster.appendChild(zelle);
    }

    // Stundenzeilen (8 Stunden)
    for (let s = 1; s <= 8; s++) {
      const stundeZelle = document.createElement('div');
      stundeZelle.style.background = 'rgba(255,255,255,0.03)';
      stundeZelle.style.borderRight = '1px solid var(--cockpit-farbe-rand)';
      stundeZelle.style.padding = '0.5rem';
      stundeZelle.style.fontSize = '0.8rem';
      stundeZelle.style.color = 'var(--cockpit-farbe-text-sekundär)';
      stundeZelle.textContent = `${s}.`;
      raster.appendChild(stundeZelle);

      for (const d of tage) {
        const zelle = document.createElement('div');
        zelle.style.borderRight = '1px solid var(--cockpit-farbe-rand)';
        zelle.style.borderBottom = '1px solid var(--cockpit-farbe-rand)';
        zelle.style.padding = '0.5rem';
        zelle.style.minHeight = '60px';
        zelle.style.cursor = 'pointer';
        zelle.style.display = 'flex';
        zelle.style.flexDirection = 'column';

        const dateStr = datumISO(d);
        const tageTermine = termine.filter((t) => {
          const tStart = new Date(t.start).toISOString().split('T')[0];
          return tStart === dateStr;
        });

        for (const t of tageTermine) {
          const div = document.createElement('div');
          div.style.background = t.farbe || 'var(--cockpit-farbe-oberfläche)';
          div.style.color = t.farbe ? '#001a26' : 'var(--cockpit-farbe-text)';
          div.style.fontSize = '0.75rem';
          div.style.fontWeight = '600';
          div.style.padding = '0.25rem 0.5rem';
          div.style.borderRadius = '4px';
          div.style.marginBottom = '0.25rem';
          div.textContent = t.titel;
          zelle.appendChild(div);
        }

        zelle.onclick = () => {
          this.oeffneTerminFormular(dateStr);
        };

        raster.appendChild(zelle);
      }
    }

    this.containerEl.appendChild(raster);
  }

  private renderListenansicht(
    termine: KalenderTermin[],
    schuljahr: string,
    fachMap: Map<string, Subject>
  ): void {
    const sortiert = [...termine].sort((a, b) => a.start.localeCompare(b.start));

    if (sortiert.length === 0) {
      const leer = document.createElement('div');
      leer.className = 'cockpit-karte cockpit-flex cockpit-flex--zentriert';
      leer.style.padding = '3rem';
      leer.innerHTML = `<div style="text-align:center"><div style="font-size:3rem; margin-bottom:1rem;">📅</div><p style="color:var(--cockpit-farbe-text-sekundär)">Keine Termine erfasst.</p></div>`;
      this.containerEl.appendChild(leer);
      return;
    }

    const liste = document.createElement('div');
    liste.className = 'cockpit-liste';

    for (const t of sortiert) {
      const fach = fachMap.get(t.fachId!);
      const dateStr = new Date(t.start).toISOString().split('T')[0];
      const unterrichtsfrei = istUnterrichtsfrei(dateStr, schuljahr);

      const item = document.createElement('div');
      item.className = 'cockpit-list-item';
      item.style.borderLeft = `4px solid ${t.farbe || 'var(--cockpit-farbe-akzent)'}`;

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const titel = document.createElement('div');
      titel.className = 'cockpit-list-item-titel';
      titel.textContent = `${t.titel} ${unterrichtsfrei ? '⚠' : ''}`;
      inhalt.appendChild(titel);

      const subtitel = document.createElement('div');
      subtitel.className = 'cockpit-list-item-subtitel';
      subtitel.textContent = `${dateStr} · ${fach?.name ?? 'Ohne Fach'} · ${t.typ}`;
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
      btnBearbeiten.onclick = () => this.oeffneTerminFormular(undefined, t.id);
      aktionen.appendChild(btnBearbeiten);

      item.appendChild(aktionen);
      liste.appendChild(item);
    }

    this.containerEl.appendChild(liste);
  }

  private async oeffneTerminFormular(dateStr?: string, terminId?: string): Promise<void> {
    const termine = await this.vault.listeOrdner<KalenderTermin>('calendar');
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const aktiveFaecher = faecher.filter((f) => !f.archiviert);

    const existing = terminId ? termine.find((t) => t.id === terminId) : null;

    const titelDefault = existing?.titel ?? '';
    const beschreibungDefault = existing?.beschreibung ?? '';
    const startDefault = existing?.start ?? (dateStr ? dateStr + 'T08:00:00' : heuteISO());
    const endeDefault = existing?.ende ?? (dateStr ? dateStr + 'T10:00:00' : heuteISO());

    const titelEingabe = prompt('Titel:', titelDefault);
    if (titelEingabe === null) return;
    const beschreibungEingabe = prompt('Beschreibung:', beschreibungDefault);
    if (beschreibungEingabe === null) return;
    const startEingabe = prompt('Start (YYYY-MM-DDTHH:MM):', startDefault);
    if (startEingabe === null) return;
    const endeEingabe = prompt('Ende (YYYY-MM-DDTHH:MM):', endeDefault);
    if (endeEingabe === null) return;

    const typOptions = ['klausur', 'abgabe', 'referat', 'privat', 'ferien', 'feiertag'];
    const typEingabe = prompt(`Typ (${typOptions.join(', ')}):`, existing?.typ ?? 'privat');
    if (typEingabe === null) return;
    const typ = typOptions.includes(typEingabe) ? typEingabe : 'privat';

    const fachEingabe = prompt(`Fach-ID (${aktiveFaecher.map((f) => f.id).join(', ')}) oder leer:`, existing?.fachId ?? '');
    if (fachEingabe === null) return;

    const farbeEingabe = prompt('Farbe (Hex z.B. #00d4ff):', existing?.farbe ?? '#00d4ff');
    if (farbeEingabe === null) return;

    const daten: Partial<KalenderTermin> = {
      titel: titelEingabe.trim(),
      beschreibung: beschreibungEingabe.trim() || undefined,
      start: startEingabe,
      ende: endeEingabe,
      ganztags: false,
      typ: typ as KalenderTermin['typ'],
      fachId: fachEingabe?.trim() || undefined,
      farbe: farbeEingabe?.trim() || '#00d4ff',
      erinnerungTage: [7, 1],
      icsUid: existing?.icsUid || `oberstufen-${erzeugeId()}`,
    };

    if (existing) {
      await this.vault.schreibeJSON('calendar', { ...existing, ...daten, updatedAt: heuteISO() } as KalenderTermin);
    } else {
      await this.vault.schreibeJSON('calendar', daten as KalenderTermin);
    }

    this.renderUI();
  }
}
