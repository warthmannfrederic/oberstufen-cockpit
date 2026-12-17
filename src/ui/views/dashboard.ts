import { App } from 'obsidian';
import { CockpitView } from '../base-view';
import { OberstufenVault } from '../../core/vault';
import { heuteISO, datumISO } from '../../core/ids';
import {
  KalenderTermin,
  Aufgabe,
  Subject,
  LernTracker,
  Note,
} from '../../models';
import {
  berechneHJL,
  fachSchnitt,
  gesamtSchnitt,
  berechneBlockI,
  berechneBlockII,
  schlageBesteHJLVor,
} from '../../core/gso';

export const VIEW_DASHBOARD = 'dashboard';
export const VIEW_NOTEN = 'noten-liste';
export const VIEW_AUFGABEN = 'aufgaben';
export const VIEW_LERNTRACKER = 'lerntracker';
export const VIEW_TAGEBUCH = 'tagebuch';

export class DashboardView extends CockpitView {
  private vault: OberstufenVault;

  constructor(leaf: any, app: App) {
    super(leaf, app);
    this.vault = new OberstufenVault(app);
  }

  getViewType(): string {
    return VIEW_DASHBOARD;
  }

  getDisplayText(): string {
    return 'Dashboard';
  }

  async render(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();
    this.renderUI();
  }

  private async renderUI(): Promise<void> {
    this.containerEl.empty();

    const [
      zeiten,
      blocker,
      termine,
      aufgaben,
      tracker,
      noten,
      faecher,
    ] = await Promise.all([
      this.vault.listeOrdner<any>('timetable'),
      this.vault.listeOrdner<any>('timetable'),
      this.vault.listeOrdner<KalenderTermin>('calendar'),
      this.vault.listeOrdner<Aufgabe>('tasks'),
      this.vault.listeOrdner<LernTracker>('learning'),
      this.vault.listeOrdner<Note>('grades'),
      this.vault.listeOrdner<Subject>('subjects'),
    ]);

    const fachMap = new Map<string, Subject>();
    for (const f of faecher.filter((f) => !f.archiviert)) {
      fachMap.set(f.id, f);
    }

    // Stundenblöcke für heutigen Wochentag
    const heute = new Date();
    const wochentagNr = heute.getDay() === 0 ? 7 : heute.getDay();
    const tagesBlocker = blocker.filter((b: any) => b.wochentag === wochentagNr);

    // Header
    const header = document.createElement('div');
    header.className = 'cockpit-flex cockpit-flex--zwischen cockpit-mb-2';
    header.style.flexWrap = 'wrap';
    header.style.gap = '1rem';
    header.style.alignItems = 'center';

    const titel = document.createElement('h1');
    titel.className = 'cockpit-titel';
    titel.textContent = 'Dashboard';
    header.appendChild(titel);

    const buttonGruppe = document.createElement('div');
    buttonGruppe.className = 'cockpit-button-gruppe';

    const btnNoten = document.createElement('button');
    btnNoten.className = 'cockpit-button cockpit-button--akzent';
    btnNoten.textContent = '📝 Note';
    btnNoten.style.fontSize = '1rem';
    btnNoten.onclick = () => this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_NOTEN, state: {} });
    buttonGruppe.appendChild(btnNoten);

    const btnAufgabe = document.createElement('button');
    btnAufgabe.className = 'cockpit-button cockpit-button--geister';
    btnAufgabe.textContent = '📋 Aufgabe';
    btnAufgabe.style.fontSize = '1rem';
    btnAufgabe.onclick = () => this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_AUFGABEN, state: {} });
    buttonGruppe.appendChild(btnAufgabe);

    const btnTimer = document.createElement('button');
    btnTimer.className = 'cockpit-button cockpit-button--geister';
    btnTimer.textContent = '⏱ Timer';
    btnTimer.style.fontSize = '1rem';
    btnTimer.onclick = () => this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_LERNTRACKER, state: {} });
    buttonGruppe.appendChild(btnTimer);

    const btnTagebuch = document.createElement('button');
    btnTagebuch.className = 'cockpit-button cockpit-button--geister';
    btnTagebuch.textContent = '📓 Tagebuch';
    btnTagebuch.style.fontSize = '1rem';
    btnTagebuch.onclick = () => this.app.workspace.getRightLeaf(false).setViewState({ type: VIEW_TAGEBUCH, state: {} });
    buttonGruppe.appendChild(btnTagebuch);

    header.appendChild(buttonGruppe);
    this.containerEl.appendChild(header);

    // Karten-Raster
    const karten = document.createElement('div');
    karten.style.display = 'grid';
    karten.style.gridTemplateColumns = 'repeat(auto-fit, minmax(280px, 1fr))';
    karten.style.gap = '1rem';
    karten.style.marginTop = '1rem';

    // 1. Heutiger Stundenplan
    const stundenplanKarte = document.createElement('div');
    stundenplanKarte.className = 'cockpit-karte';
    stundenplanKarte.style.padding = '1.25rem';

    const spTitel = document.createElement('div');
    spTitel.className = 'cockpit-label';
    spTitel.textContent = 'Heutiger Stundenplan';
    stundenplanKarte.appendChild(spTitel);

    if (tagesBlocker.length === 0) {
      const kein = document.createElement('div');
      kein.style.padding = '1rem';
      kein.style.color = 'var(--cockpit-farbe-text-sekundär)';
      kein.textContent = 'Kein Unterricht heute.';
      stundenplanKarte.appendChild(kein);
    } else {
      const spListe = document.createElement('div');
      spListe.className = 'cockpit-liste';
      spListe.style.marginTop = '0.5rem';

      for (const b of tagesBlocker) {
        const fach = fachMap.get(b.fachId);
        if (!fach) continue;

        const item = document.createElement('div');
        item.className = 'cockpit-list-item';
        item.style.borderLeft = `4px solid ${fach.farbe}`;

        const inhalt = document.createElement('div');
        inhalt.className = 'cockpit-list-item-inhalt';

        const kurz = document.createElement('div');
        kurz.className = 'cockpit-list-item-titel';
        kurz.textContent = `${fach.kurzName} – ${fach.name}`;
        inhalt.appendChild(kurz);

        const details = document.createElement('div');
        details.className = 'cockpit-list-item-subtitel';
        details.textContent = `Stunde ${b.stunde} · ${b.raum || '–'}`;
        inhalt.appendChild(details);
        item.appendChild(inhalt);
        spListe.appendChild(item);
      }

      stundenplanKarte.appendChild(spListe);
    }

    karten.appendChild(stundenplanKarte);

    // 2. Nächste Klausuren & Abgaben mit Countdown
    const termineKarte = document.createElement('div');
    termineKarte.className = 'cockpit-karte';
    termineKarte.style.padding = '1.25rem';

    const tTitel = document.createElement('div');
    tTitel.className = 'cockpit-label';
    tTitel.textContent = 'Nächste Klausuren & Abgaben';
    termineKarte.appendChild(tTitel);

    const zukünftigeTermine = termine
      .filter((t) => t.typ === 'klausur' || t.typ === 'abgabe')
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 5);

    if (zukünftigeTermine.length === 0) {
      const kein = document.createElement('div');
      kein.style.padding = '1rem';
      kein.style.color = 'var(--cockpit-farbe-text-sekundär)';
      kein.textContent = 'Keine kommenden Klausuren oder Abgaben.';
      termineKarte.appendChild(kein);
    } else {
      const tListe = document.createElement('div');
      tListe.className = 'cockpit-liste';
      tListe.style.marginTop = '0.5rem';

      const heuteDatum = new Date();
      heuteDatum.setHours(0, 0, 0, 0);

      for (const t of zukünftigeTermine) {
        const fach = fachMap.get(t.fachId!);
        const terminDatum = new Date(t.start);
        terminDatum.setHours(0, 0, 0, 0);
        const tage = Math.ceil((terminDatum.getTime() - heuteDatum.getTime()) / (1000 * 60 * 60 * 24));

        const item = document.createElement('div');
        item.className = 'cockpit-list-item';
        item.style.borderLeft = `4px solid ${t.farbe || 'var(--cockpit-farbe-akzent)'}`;

        const inhalt = document.createElement('div');
        inhalt.className = 'cockpit-list-item-inhalt';

        const kurz = document.createElement('div');
        kurz.className = 'cockpit-list-item-titel';
        kurz.textContent = `${t.titel} ${fach ? `(${fach.kurzName})` : ''}`;
        inhalt.appendChild(kurz);

        const datumDiv = document.createElement('div');
        datumDiv.className = 'cockpit-list-item-subtitel';
        datumDiv.textContent = new Date(t.start).toLocaleDateString('de-DE');
        inhalt.appendChild(datumDiv);
        item.appendChild(inhalt);

        const countdown = document.createElement('div');
        countdown.className = `cockpit-countdown ${tage < 0 ? 'cockpit-countdown--ueberfaellig' : ''}`;
        countdown.textContent = tage < 0 ? 'Überfällig' : tage === 0 ? 'Heute' : `In ${tage} Tagen`;
        item.appendChild(countdown);

        tListe.appendChild(item);
      }

      termineKarte.appendChild(tListe);
    }

    karten.appendChild(termineKarte);

    // 3. Offene Hausaufgaben
    const aufgabenKarte = document.createElement('div');
    aufgabenKarte.className = 'cockpit-karte';
    aufgabenKarte.style.padding = '1.25rem';

    const aTitel = document.createElement('div');
    aTitel.className = 'cockpit-label';
    aTitel.textContent = 'Offene Hausaufgaben';
    aufgabenKarte.appendChild(aTitel);

    const offeneAufgaben = aufgaben
      .filter((a) => a.status === 'offen')
      .sort((a, b) => a.faelligAm.localeCompare(b.faelligAm))
      .slice(0, 5);

    if (offeneAufgaben.length === 0) {
      const kein = document.createElement('div');
      kein.style.padding = '1rem';
      kein.style.color = 'var(--cockpit-farbe-text-sekundär)';
      kein.textContent = 'Keine offenen Aufgaben.';
      aufgabenKarte.appendChild(kein);
    } else {
      const aListe = document.createElement('div');
      aListe.className = 'cockpit-liste';
      aListe.style.marginTop = '0.5rem';

      const heuteStr = datumISO();

      for (const a of offeneAufgaben) {
        const fach = fachMap.get(a.fachId);
        const überfällig = a.faelligAm < heuteStr;

        const item = document.createElement('div');
        item.className = 'cockpit-list-item';
        if (überfällig) item.classList.add('cockpit-list-item--ueberfaellig');

        const inhalt = document.createElement('div');
        inhalt.className = 'cockpit-list-item-inhalt';

        const kurz = document.createElement('div');
        kurz.className = 'cockpit-list-item-titel';
        kurz.textContent = `${a.titel} ${fach ? `(${fach.kurzName})` : ''}`;
        inhalt.appendChild(kurz);

        const datumDiv = document.createElement('div');
        datumDiv.className = 'cockpit-list-item-subtitel';
        datumDiv.textContent = `Fällig: ${a.faelligAm} ${überfällig ? '⚠' : ''}`;
        inhalt.appendChild(datumDiv);
        item.appendChild(inhalt);
        aListe.appendChild(item);
      }

      aufgabenKarte.appendChild(aListe);
    }

    karten.appendChild(aufgabenKarte);

    this.containerEl.appendChild(karten);

    // 4. Notenschnitt & Lernfortschritt (zweite Reihe)
    const karten2 = document.createElement('div');
    karten2.style.display = 'grid';
    karten2.style.gridTemplateColumns = 'repeat(auto-fit, minmax(280px, 1fr))';
    karten2.style.gap = '1rem';
    karten2.style.marginTop = '1rem';

    // Notenschnitt
    const schnittKarte = document.createElement('div');
    schnittKarte.className = 'cockpit-karte';
    schnittKarte.style.padding = '1.5rem';
    schnittKarte.style.textAlign = 'center';

    const sTitel = document.createElement('div');
    sTitel.className = 'cockpit-label';
    sTitel.textContent = 'Aktueller Notenschnitt';
    schnittKarte.appendChild(sTitel);

    const alleHjl: (number | null)[] = [];
    for (const fach of faecher.filter((f) => !f.archiviert)) {
      for (const hj of ['12/1', '12/2', '13/1', '13/2']) {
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
        alleHjl.push(hjl.finaleHjl ?? hjl.hjl);
      }
    }

    const gs = gesamtSchnitt(alleHjl);

    const sWert = document.createElement('div');
    sWert.style.fontSize = '2.5rem';
    sWert.style.fontWeight = '700';
    sWert.style.color = 'var(--cockpit-farbe-akzent)';
    sWert.textContent = gs.wert !== null ? gs.wert.toFixed(2) : '–';
    schnittKarte.appendChild(sWert);

    const sInfo = document.createElement('div');
    sInfo.style.fontSize = '0.85rem';
    sInfo.style.color = 'var(--cockpit-farbe-text-sekundär)';
    sInfo.textContent = gs.anzahl > 0 ? `${gs.anzahl} Halbjahresleistungen` : 'Noch keine Noten';
    schnittKarte.appendChild(sInfo);

    karten2.appendChild(schnittKarte);

    // Lernfortschritt
    const fortschrittKarte = document.createElement('div');
    fortschrittKarte.className = 'cockpit-karte';
    fortschrittKarte.style.padding = '1.5rem';
    fortschrittKarte.style.textAlign = 'center';

    const fTitel = document.createElement('div');
    fTitel.className = 'cockpit-label';
    fTitel.textContent = 'Lernfortschritt';
    fortschrittKarte.appendChild(fTitel);

    const offeneAufgabenAnzahl = aufgaben.filter((a) => a.status === 'offen').length;
    const erledigteAufgabenAnzahl = aufgaben.filter((a) => a.status === 'erledigt').length;
    const gesamtAufgaben = aufgaben.length;
    const fortschrittProzent = gesamtAufgaben > 0 ? Math.round((erledigteAufgabenAnzahl / gesamtAufgaben) * 100) : 0;

    const fWert = document.createElement('div');
    fWert.style.fontSize = '2.5rem';
    fWert.style.fontWeight = '700';
    fWert.style.color = 'var(--cockpit-farbe-akzent)';
    fWert.textContent = fortschrittProzent + '%';
    fortschrittKarte.appendChild(fWert);

    const fInfo = document.createElement('div');
    fInfo.style.fontSize = '0.85rem';
    fInfo.style.color = 'var(--cockpit-farbe-text-sekundär)';
    fInfo.textContent = `${erledigteAufgabenAnzahl} von ${gesamtAufgaben} Aufgaben erledigt`;
    fortschrittKarte.appendChild(fInfo);

    karten2.appendChild(fortschrittKarte);

    // Lernzeit diese Woche
    const lernzeitKarte = document.createElement('div');
    lernzeitKarte.className = 'cockpit-karte';
    lernzeitKarte.style.padding = '1.5rem';
    lernzeitKarte.style.textAlign = 'center';

    const lTitel = document.createElement('div');
    lTitel.className = 'cockpit-label';
    lTitel.textContent = 'Lernzeit (alle Tracker)';
    lernzeitKarte.appendChild(lTitel);

    const gesamtLernzeit = tracker.reduce((sum, t) => sum + t.gesamtLernzeitMinuten, 0);
    const lWert = document.createElement('div');
    lWert.style.fontSize = '2.5rem';
    lWert.style.fontWeight = '700';
    lWert.style.color = 'var(--cockpit-farbe-akzent)';
    lWert.textContent = `${Math.floor(gesamtLernzeit / 60)} Std ${gesamtLernzeit % 60} Min`;
    lernzeitKarte.appendChild(lWert);

    const lInfo = document.createElement('div');
    lInfo.style.fontSize = '0.85rem';
    lInfo.style.color = 'var(--cockpit-farbe-text-sekundär)';
    lInfo.textContent = `${tracker.length} aktive Tracker`;
    lernzeitKarte.appendChild(lInfo);

    karten2.appendChild(lernzeitKarte);

    this.containerEl.appendChild(karten2);

    // 5. Abitur-Prognose Vorschau
    const prognoseKarte = document.createElement('div');
    prognoseKarte.className = 'cockpit-karte';
    prognoseKarte.style.padding = '1.5rem';
    prognoseKarte.style.marginTop = '1rem';

    const pTitel = document.createElement('div');
    pTitel.className = 'cockpit-label';
    pTitel.textContent = 'Abitur-Prognose (Vorschau)';
    prognoseKarte.appendChild(pTitel);

    const hjlListe: number[] = [];
    for (const fach of faecher.filter((f) => !f.archiviert)) {
      for (const hj of ['12/1', '12/2', '13/1', '13/2']) {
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
        if (hjl.finaleHjl !== null) hjlListe.push(hjl.finaleHjl);
        else if (hjl.hjl !== null) hjlListe.push(hjl.hjl);
      }
    }

    if (hjlListe.length > 0) {
      const beste40 = schlageBesteHJLVor(hjlListe);
      const blockI = berechneBlockI(beste40, null, null);
      const blockII = berechneBlockII([0, 0, 0, 0, 0]); // Platzhalter
      const gesamtP = blockI.punkte + blockII.punkte;
      const { note, zehntel } = this.berechneGesamtnote(gesamtP);

      const pInfo = document.createElement('div');
      pInfo.style.fontSize = '0.9rem';
      pInfo.style.color = 'var(--cockpit-farbe-text-sekundär)';
      pInfo.innerHTML = `
        <div style="margin-bottom:0.5rem"><strong>Block I:</strong> ${blockI.punkte.toFixed(0)} / 600 Punkte (beste ${beste40.length} HJL)</div>
        <div style="margin-bottom:0.5rem"><strong>Gesamt:</strong> ${gesamtP} / 900 Punkte</div>
        <div><strong>Note:</strong> ${note !== null ? note.toFixed(1) : '–'} (bei P ≥ 300)</div>
      `;
      prognoseKarte.appendChild(pInfo);
    } else {
      const kein = document.createElement('div');
      kein.style.padding = '1rem';
      kein.style.color = 'var(--cockpit-farbe-text-sekundär)';
      kein.textContent = 'Noch keine HJL für die Prognose erfasst.';
      prognoseKarte.appendChild(kein);
    }

    this.containerEl.appendChild(prognoseKarte);
  }

  private berechneGesamtnote(p: number): { note: number | null; zehntel: number | null } {
    if (p < 300) return { note: null, zehntel: null };
    const zehntel = Math.max(10, Math.floor((1020 - p) / 18));
    return { note: zehntel / 10, zehntel };
  }
}
