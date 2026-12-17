import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { erzeugeId, heuteISO, datumISO } from '../../core/ids';
import {
  LernTracker,
  LernThema,
  LernZeitstempel,
  KalenderTermin,
} from '../../models';
import { Subject } from '../../models';

export const VIEW_LERNTRACKER = 'lerntracker';

export type LernTrackerModus = 'liste' | 'detail';

export class LernTrackerView extends CockpitView {
  private vault: OberstufenVault;
  private modus: LernTrackerModus = 'liste';
  private ausgewählterTrackerId: string | null = null;
  private laufenderTimerId: string | null = null; // ID des aktuell laufenden Zeitstempels
  private timerIntervall: number | null = null;

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_LERNTRACKER;
  }

  getDisplayText(): string {
    return 'Lern-Tracker';
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    if (this.modus === 'liste') {
      await this.renderListe();
    } else {
      await this.renderDetail();
    }
  }

  // ============================================================================
  // LISTE
  // ============================================================================
  private async renderListe(): Promise<void> {
    const tracker = await this.vault.listeOrdner<LernTracker>('learning');
    const termine = await this.vault.listeOrdner<KalenderTermin>('calendar');
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const fachMap = new Map<string, Subject>();
    for (const f of faecher) fachMap.set(f.id, f);

    // Header
    const header = document.createElement('div');
    header.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';
    header.style.flexWrap = 'wrap';
    header.style.gap = '1rem';
    header.style.alignItems = 'center';

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Lern-Tracker';
    header.appendChild(titel);

    const btnNeu = document.createElement('button');
    btnNeu.className = 'cockpit-button cockpit-button--akzent';
    btnNeu.textContent = '+ Tracker anlegen';
    btnNeu.onclick = () => this.neuerTracker(termine);
    header.appendChild(btnNeu);

    this.containerEl.appendChild(header);

    if (tracker.length === 0) {
      const leer = document.createElement('div');
      leer.className = 'cockpit-karte cockpit-flex cockpit-flex--zentriert';
      leer.style.padding = '3rem';
      leer.innerHTML = `<div style="text-align:center"><div style="font-size:3rem; margin-bottom:1rem;">📚</div><p style="color:var(--cockpit-farbe-text-sekundär)">Noch keine Lern-Tracker angelegt. Lege einen Tracker für eine Klausur oder Abgabe an.</p></div>`;
      this.containerEl.appendChild(leer);
      return;
    }

    // Sortieren: Tracker mit laufendem Timer zuerst, dann nach Termin
    tracker.sort((a, b) => {
      const aLäuft = a.zeitstaempel.some((z) => !z.ende);
      const bLäuft = b.zeitstaempel.some((z) => !z.ende);
      if (aLäuft !== bLäuft) return aLäuft ? -1 : 1;
      return 0;
    });

    const liste = document.createElement('div');
    liste.className = 'cockpit-liste';

    for (const t of tracker) {
      const termin = termine.find((tm) => tm.id === t.terminId);
      const laufend = t.zeitstaempel.some((z) => !z.ende);
      const fortschritt = this.berechneFortschritt(t);

      const item = document.createElement('div');
      item.className = 'cockpit-list-item';
      item.style.borderLeft = `4px solid var(--cockpit-farbe-akzent)`;

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const titelDiv = document.createElement('div');
      titelDiv.className = 'cockpit-list-item-titel';
      titelDiv.textContent = termin?.titel || 'Ohne Termin';
      inhalt.appendChild(titelDiv);

      const subtitel = document.createElement('div');
      subtitel.className = 'cockpit-list-item-subtitel';
      let zeitInfo = `Gesamt: ${Math.round(t.gesamtLernzeitMinuten / 60)} Std ${t.gesamtLernzeitMinuten % 60} Min`;
      if (laufend) {
        const aktiv = t.zeitstaempel.find((z) => !z.ende)!;
        const laufendMin = Math.floor((Date.now() - new Date(aktiv.start).getTime()) / 60000);
        zeitInfo += ` · Läuft seit ${laufendMin} Min`;
      }
      if (termin) {
        const tage = this.tageBis(termin.start);
        zeitInfo += ` · ${tage} Tage bis Termin`;
      }
      subtitel.textContent = zeitInfo;
      inhalt.appendChild(subtitel);
      item.appendChild(inhalt);

      const rechts = document.createElement('div');
      rechts.style.display = 'flex';
      rechts.style.alignItems = 'center';
      rechts.style.gap = '0.5rem';

      const ring = document.createElement('div');
      ring.className = 'cockpit-ring';
      ring.style.width = '56px';
      ring.style.height = '56px';
      ring.style.marginRight = '0.5rem';

      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.className = 'cockpit-ring-svg';
      svg.setAttribute('viewBox', '0 0 100 100');

      const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      bg.className = 'cockpit-ring-bg';
      bg.setAttribute('cx', '50');
      bg.setAttribute('cy', '50');
      bg.setAttribute('r', '42');
      svg.appendChild(bg);

      const fg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      fg.className = 'cockpit-ring-fg';
      fg.setAttribute('cx', '50');
      fg.setAttribute('cy', '50');
      fg.setAttribute('r', '42');
      const dash = 283;
      fg.setAttribute('stroke-dasharray', String(dash));
      fg.setAttribute('stroke-dashoffset', String(dash * (1 - fortschritt / 100)));
      fg.setAttribute('stroke', fortschritt >= 100 ? 'var(--cockpit-farbe-erfolg)' : 'var(--cockpit-farbe-akzent)');
      svg.appendChild(fg);
      ring.appendChild(svg);

      const wert = document.createElement('div');
      wert.style.fontSize = '0.75rem';
      wert.style.fontWeight = '700';
      wert.style.color = 'var(--cockpit-farbe-text)';
      wert.textContent = Math.round(fortschritt) + '%';
      ring.appendChild(wert);

      rechts.appendChild(ring);

      const btnDetail = document.createElement('button');
      btnDetail.className = 'cockpit-button cockpit-button--geister';
      btnDetail.textContent = 'Öffnen';
      btnDetail.style.fontSize = '0.85rem';
      btnDetail.style.padding = '0.5rem 1rem';
      btnDetail.onclick = () => {
        this.ausgewählterTrackerId = t.id;
        this.modus = 'detail';
        this.renderUI();
      };
      rechts.appendChild(btnDetail);

      if (laufend) {
        const btnStop = document.createElement('button');
        btnStop.className = 'cockpit-button cockpit-button--geister';
        btnStop.textContent = '⏹';
        btnStop.style.fontSize = '1.2rem';
        btnStop.style.padding = '0.25rem 0.6rem';
        btnStop.style.minWidth = 'var(--cockpit-touch-ziel-min)';
        btnStop.style.minHeight = 'var(--cockpit-touch-ziel-min)';
        btnStop.style.color = 'var(--cockpit-farbe-fehler)';
        btnStop.onclick = async () => {
          await this.stoppeTimer(t);
          this.renderUI();
        };
        rechts.appendChild(btnStop);
      }

      item.appendChild(rechts);
      liste.appendChild(item);
    }

    this.containerEl.appendChild(liste);
  }

  // ============================================================================
  // DETAIL
  // ============================================================================
  private async renderDetail(): Promise<void> {
    const tracker = await this.vault.leseJSON<LernTracker>(
      this.vault.dateiPfad('learning', this.ausgewählterTrackerId!)
    );
    if (!tracker) {
      this.modus = 'liste';
      this.renderUI();
      return;
    }

    const termine = await this.vault.listeOrdner<KalenderTermin>('calendar');
    const faecher = await this.vault.listeOrdner<Subject>('subjects');
    const fachMap = new Map<string, Subject>();
    for (const f of faecher) fachMap.set(f.id, f);

    const termin = termine.find((tm) => tm.id === tracker.terminId);

    this.containerEl.empty();

    // Zurück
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
    titel.textContent = termin?.titel || 'Lern-Tracker';
    this.containerEl.appendChild(titel);

    if (termin) {
      const tage = this.tageBis(termin.start);
      const tageDiv = document.createElement('div');
      tageDiv.style.fontSize = '1.25rem';
      tageDiv.style.fontWeight = '700';
      tageDiv.style.color = tage < 0 ? 'var(--cockpit-farbe-fehler)' : 'var(--cockpit-farbe-akzent)';
      tageDiv.textContent = tage < 0 ? 'Termin vorbei' : `${tage} Tage bis zum Termin`;
      this.containerEl.appendChild(tageDiv);
    }

    // Themen-Liste
    const themenTitel = document.createElement('h2');
    themenTitel.className = 'cockpit-titel';
    themenTitel.textContent = 'Themen-Checkliste';
    themenTitel.style.marginTop = '1.5rem';
    this.containerEl.appendChild(themenTitel);

    const themenListe = document.createElement('div');
    themenListe.className = 'cockpit-liste';

    for (const thema of tracker.thema) {
      const item = document.createElement('div');
      item.className = 'cockpit-list-item';

      const inhalt = document.createElement('div');
      inhalt.className = 'cockpit-list-item-inhalt';

      const themaTitel = document.createElement('div');
      themaTitel.className = 'cockpit-list-item-titel';
      themaTitel.textContent = thema.name;
      inhalt.appendChild(themaTitel);

      const ampel = document.createElement('span');
      ampel.className = `cockpit-ampel cockpit-ampel--${thema.ampel}`;
      const punkt = document.createElement('span');
      punkt.className = 'cockpit-ampel-punkt';
      punkt.style.backgroundColor =
        thema.ampel === 'unsicher'
          ? 'var(--cockpit-ampel-unsicher)'
          : thema.ampel === 'geht_so'
          ? 'var(--cockpit-ampel-geht-so)'
          : 'var(--cockpit-ampel-sitzt)';
      ampel.appendChild(punkt);
      const ampelText = document.createElement('span');
      ampelText.style.marginLeft = '0.5rem';
      ampelText.textContent =
        thema.ampel === 'unsicher' ? 'unsicher' : thema.ampel === 'geht_so' ? 'geht so' : 'sitzt';
      ampel.appendChild(ampelText);
      inhalt.appendChild(ampel);

      const zeitInfo = document.createElement('div');
      zeitInfo.className = 'cockpit-list-item-subtitel';
      zeitInfo.textContent = `${thema.lernzeitMinuten} Min. Lernzeit`;
      inhalt.appendChild(zeitInfo);
      item.appendChild(inhalt);

      const rechts = document.createElement('div');
      rechts.style.display = 'flex';
      rechts.style.alignItems = 'center';
      rechts.style.gap = '0.5rem';

      // Ampel wechseln
      const btnAmpel = document.createElement('button');
      btnAmpel.className = 'cockpit-button cockpit-button--geister';
      btnAmpel.textContent = 'Ampel';
      btnAmpel.style.fontSize = '0.8rem';
      btnAmpel.style.padding = '0.4rem 0.8rem';
      btnAmpel.onclick = () => {
        const neuer = this.naechsteAmpel(thema.ampel);
        this.setzeAmpel(tracker.id, thema.id, neuer);
      };
      rechts.appendChild(btnAmpel);

      // Timer
      const läuftFürDiesesThema = tracker.zeitstaempel.some((z) => z.themaId === thema.id && !z.ende);
      const btnTimer = document.createElement('button');
      btnTimer.className = `cockpit-button ${läuftFürDiesesThema ? 'cockpit-button--geister' : 'cockpit-button--akzent'}`;
      btnTimer.textContent = läuftFürDiesesThema ? '⏱ Läuft' : '▶ Timer';
      btnTimer.style.fontSize = '0.8rem';
      btnTimer.style.padding = '0.4rem 0.8rem';
      btnTimer.onclick = () => {
        if (läuftFürDiesesThema) {
          this.stoppeTimer(tracker);
        } else {
          this.starteTimer(tracker, thema.id);
        }
        this.renderUI();
      };
      rechts.appendChild(btnTimer);

      // Manuelle Zeit
      const btnZeit = document.createElement('button');
      btnZeit.className = 'cockpit-button cockpit-button--geister';
      btnZeit.textContent = '+ Zeit';
      btnZeit.style.fontSize = '0.8rem';
      btnZeit.style.padding = '0.4rem 0.8rem';
      btnZeit.onclick = () => {
        const minuten = prompt('Lernzeit hinzufügen (Minuten):', '');
        if (minuten !== null) {
          const m = parseInt(minuten, 10);
          if (!isNaN(m) && m > 0) {
            this.fuegeManuelleZeitHinzu(tracker.id, thema.id, m);
          }
        }
      };
      rechts.appendChild(btnZeit);

      item.appendChild(rechts);
      themenListe.appendChild(item);
    }

    this.containerEl.appendChild(themenListe);

    // Neues Thema hinzufügen
    const neuThemaBox = document.createElement('div');
    neuThemaBox.className = 'cockpit-karte cockpit-mt-2';
    neuThemaBox.style.padding = '1.5rem';
    neuThemaBox.innerHTML = `
      <h2 class="cockpit-titel" style="margin-top:0">Neues Thema</h2>
    `;
    const neuInput = document.createElement('input');
    neuInput.className = 'cockpit-eingabe';
    neuInput.type = 'text';
    neuInput.placeholder = 'Themenname…';
    neuInput.style.marginTop = '0.5rem';
    neuInput.style.width = '100%';
    neuThemaBox.appendChild(neuInput);

    const btnThemaHinzufuegen = document.createElement('button');
    btnThemaHinzufuegen.className = 'cockpit-button cockpit-button--akzent';
    btnThemaHinzufuegen.textContent = 'Thema hinzufügen';
    btnThemaHinzufuegen.style.marginTop = '0.75rem';
    btnThemaHinzufuegen.onclick = async () => {
      const name = neuInput.value.trim();
      if (!name) return;
      const neuesThema: LernThema = {
        id: erzeugeId('thema'),
        name,
        ampel: 'unsicher',
        lernzeitMinuten: 0,
      };
      await this.vault.schreibeJSON('learning', {
        ...tracker,
        thema: [...tracker.thema, neuesThema],
        updatedAt: heuteISO(),
      } as LernTracker);
      this.renderUI();
    };
    neuThemaBox.appendChild(btnThemaHinzufuegen);
    this.containerEl.appendChild(neuThemaBox);

    // Gesamtzeit
    const gesamtBox = document.createElement('div');
    gesamtBox.className = 'cockpit-karte cockpit-mt-2';
    gesamtBox.style.padding = '1.5rem';
    gesamtBox.style.background = 'rgba(0, 212, 255, 0.05)';
    gesamtBox.style.border = '1px solid var(--cockpit-farbe-akzent)';
    const gesamtLabel = document.createElement('div');
    gesamtLabel.className = 'cockpit-label';
    gesamtLabel.textContent = 'Gesamtlernzeit';
    gesamtBox.appendChild(gesamtLabel);
    const gesamtWert = document.createElement('div');
    gesamtWert.style.fontSize = '2rem';
    gesamtWert.style.fontWeight = '700';
    gesamtWert.style.color = 'var(--cockpit-farbe-akzent)';
    gesamtWert.textContent = `${Math.floor(tracker.gesamtLernzeitMinuten / 60)} Std ${tracker.gesamtLernzeitMinuten % 60} Min`;
    gesamtBox.appendChild(gesamtWert);
    this.containerEl.appendChild(gesamtBox);
  }

  // ============================================================================
  // HILFSFUNKTIONEN
  // ============================================================================

  private berechneFortschritt(tracker: LernTracker): number {
    if (tracker.thema.length === 0) return 0;
    let gesamt = 0;
    for (const thema of tracker.thema) {
      // Ampel: unsicher=0, geht_so=0.5, sitzt=1
      const ampelWert = thema.ampel === 'unsicher' ? 0 : thema.ampel === 'geht_so' ? 0.5 : 1;
      gesamt += ampelWert;
    }
    return (gesamt / tracker.thema.length) * 100;
  }

  private tageBis(datumISO: string): number {
    const heute = new Date();
    heute.setHours(0, 0, 0, 0);
    const ziel = new Date(datumISO + 'T00:00:00');
    const diff = ziel.getTime() - heute.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  private naechsteAmpel(aktuell: string): 'unsicher' | 'geht_so' | 'sitzt' {
    if (aktuell === 'unsicher') return 'geht_so';
    if (aktuell === 'geht_so') return 'sitzt';
    return 'unsicher';
  }

  private async setzeAmpel(trackerId: string, themaId: string, neueAmpel: 'unsicher' | 'geht_so' | 'sitzt'): Promise<void> {
    const tracker = await this.vault.leseJSON<LernTracker>(
      this.vault.dateiPfad('learning', trackerId)
    );
    if (!tracker) return;
    tracker.thema = tracker.thema.map((t) =>
      t.id === themaId ? { ...t, ampel: neueAmpel } : t
    );
    await this.vault.schreibeJSON('learning', {
      ...tracker,
      updatedAt: heuteISO(),
    } as LernTracker);
  }

  private async starteTimer(tracker: LernTracker, themaId: string): Promise<void> {
    // Prüfen, ob bereits ein Timer läuft
    const laufend = tracker.zeitstaempel.find((z) => !z.ende);
    if (laufend) {
      alert('Es läuft bereits ein Timer. Bitte zuerst stoppen.');
      return;
    }

    const neuerStempel: LernZeitstempel = {
      id: erzeugeId('stempel'),
      themaId,
      start: new Date().toISOString(),
      ende: null,
    };

    await this.vault.schreibeJSON('learning', {
      ...tracker,
      zeitstaempel: [...tracker.zeitstaempel, neuerStempel],
      updatedAt: heuteISO(),
    } as LernTracker);

    this.laufenderTimerId = neuerStempel.id;
    this.starteTimerIntervall();
  }

  private async stoppeTimer(tracker: LernTracker): Promise<void> {
    const laufend = tracker.zeitstaempel.find((z) => !z.ende);
    if (!laufend) return;

    const ende = new Date().toISOString();
    const start = new Date(laufend.start).getTime();
    const endeZeit = new Date(ende).getTime();
    const minuten = Math.round((endeZeit - start) / 60000);

    // Zeit dem Thema hinzufügen
    tracker.thema = tracker.thema.map((t) =>
      t.id === laufend.themaId ? { ...t, lernzeitMinuten: t.lernzeitMinuten + minuten } : t
    );
    tracker.gesamtLernzeitMinuten += minuten;

    // Zeitstempel beenden
    tracker.zeitstaempel = tracker.zeitstaempel.map((z) =>
      z.id === laufend.id ? { ...z, ende } : z
    );

    await this.vault.schreibeJSON('learning', {
      ...tracker,
      updatedAt: heuteISO(),
    } as LernTracker);

    this.laufenderTimerId = null;
    if (this.timerIntervall) {
      clearInterval(this.timerIntervall);
      this.timerIntervall = null;
    }
  }

  private starteTimerIntervall(): void {
    if (this.timerIntervall) return;
    this.timerIntervall = window.setInterval(() => {
      // Nur UI auffrischen, keine Daten schreiben
      this.renderUI();
    }, 30000); // alle 30 Sekunden
  }

  private async fuegeManuelleZeitHinzu(trackerId: string, themaId: string, minuten: number): Promise<void> {
    const tracker = await this.vault.leseJSON<LernTracker>(
      this.vault.dateiPfad('learning', trackerId)
    );
    if (!tracker) return;

    tracker.thema = tracker.thema.map((t) =>
      t.id === themaId ? { ...t, lernzeitMinuten: t.lernzeitMinuten + minuten } : t
    );
    tracker.gesamtLernzeitMinuten += minuten;

    await this.vault.schreibeJSON('learning', {
      ...tracker,
      updatedAt: heuteISO(),
    } as LernTracker);
  }

  private async neuerTracker(termine: KalenderTermin[]): Promise<void> {
    const titel = prompt('Titel (z. B. Mathe-Klausur):', '');
    if (titel === null || !titel.trim()) return;

    const terminOptions = termine.map((t) => `${t.id}:${t.titel}`).join(', ');
    const terminIdEingabe = prompt(`Termin-ID (${terminOptions}) oder leer:`, '');
    if (terminIdEingabe === null) return;

    const tracker: Partial<LernTracker> = {
      terminId: terminIdEingabe.trim() || undefined,
      thema: [],
      zeitstaempel: [],
      gesamtLernzeitMinuten: 0,
    };

    await this.vault.schreibeJSON('learning', tracker as LernTracker);
    this.renderUI();
  }

  onClose(): void {
    if (this.timerIntervall) {
      clearInterval(this.timerIntervall);
      this.timerIntervall = null;
    }
  }
}
