import { App, Modal, Setting, ButtonComponent } from 'obsidian';
import { OberstufenVault } from '../core/vault';
import { erzeugeId, heuteISO } from '../core/ids';
import { Subject, StundenZeit, StundenBlock } from '../models';

export class WizardModal extends Modal {
  private vault: OberstufenVault;
  private schritt: number = 0;
  private faecher: Subject[] = [];
  private zeiten: StundenZeit[] = [];
  private blocker: StundenBlock[] = [];

  constructor(app: App, private onFinish: () => void) {
    super(app);
    this.vault = new OberstufenVault(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('cockpit-wizard-modal');

    const titel = contentEl.createEl('h2', { text: 'Willkommen im Oberstufen-Cockpit' });
    titel.style.color = 'var(--cockpit-farbe-text)';
    titel.style.fontSize = '1.5rem';
    titel.style.marginBottom = '0.5rem';

    const untertitel = contentEl.createEl('p', {
      text: 'Richte dein Cockpit ein: Zuerst legst du deine Fächer an, dann deinen Stundenplan.',
    });
    untertitel.style.color = 'var(--cockpit-farbe-text-sekundär)';
    untertitel.style.marginBottom = '1.5rem';

    this.renderSchritt(contentEl);
  }

  private renderSchritt(container: HTMLElement): void {
    container.empty();

    const titel = container.createEl('h2', { text: this.schrittTitel() });
    titel.style.color = 'var(--cockpit-farbe-text)';
    titel.style.marginBottom = '1rem';

    if (this.schritt === 0) {
      this.renderFaecherSchritt(container);
    } else if (this.schritt === 1) {
      this.renderStundenplanSchritt(container);
    } else if (this.schritt === 2) {
      this.renderAbschlussSchritt(container);
    }

    // Navigation
    const nav = container.createEl('div');
    nav.style.display = 'flex';
    nav.style.justifyContent = 'space-between';
    nav.style.marginTop = '1.5rem';
    nav.style.gap = '0.75rem';

    if (this.schritt > 0) {
      const btnZurück = container.createEl('button', {
        text: '← Zurück',
      }) as HTMLButtonElement & { addClass: (c: string) => void };
      btnZurück.addClass('cockpit-button cockpit-button--geister');
      btnZurück.onclick = () => {
        this.schritt--;
        this.renderSchritt(container);
      };
      nav.appendChild(btnZurück);
    }

    const btnWeiter = container.createEl('button', {
      text: this.schritt === 2 ? 'Fertigstellen' : 'Weiter →',
    }) as HTMLButtonElement & { addClass: (c: string) => void };
    btnWeiter.addClass('cockpit-button cockpit-button--akzent');
    btnWeiter.onclick = () => this.weiter(container);
    nav.appendChild(btnWeiter);
  }

  private schrittTitel(): string {
    switch (this.schritt) {
      case 0:
        return 'Schritt 1 von 3: Fächer anlegen';
      case 1:
        return 'Schritt 2 von 3: Stundenplan';
      case 2:
        return 'Schritt 3 von 3: Abschluss';
      default:
        return 'Einrichtung';
    }
  }

  private renderFaecherSchritt(container: HTMLElement): void {
    const hinweis = container.createEl('p', {
      text: 'Lege deine Fächer an. Du kannst später jederzeit weitere hinzufügen.',
    });
    hinweis.style.color = 'var(--cockpit-farbe-text-sekundär)';
    hinweis.style.marginBottom = '1rem';

    const liste = container.createEl('div');
    liste.style.marginBottom = '1rem';

    const rendereListe = () => {
      liste.empty();
      if (this.faecher.length === 0) {
        const leer = liste.createEl('p', {
          text: 'Noch keine Fächer angelegt.',
        });
        leer.style.color = 'var(--cockpit-farbe-text-sekundär)';
        leer.style.fontStyle = 'italic';
      }
      for (const fach of this.faecher) {
        const item = liste.createEl('div');
        item.style.display = 'flex';
        item.style.alignItems = 'center';
        item.style.gap = '0.5rem';
        item.style.padding = '0.5rem';
        item.style.background = 'rgba(255,255,255,0.03)';
        item.style.border = '1px solid var(--cockpit-farbe-rand)';
        item.style.borderRadius = 'var(--cockpit-radius-button)';
        item.style.marginBottom = '0.5rem';

        const farbe = item.createEl('div');
        farbe.style.width = '24px';
        farbe.style.height = '24px';
        farbe.style.borderRadius = '50%';
        farbe.style.backgroundColor = fach.farbe;

        const name = item.createEl('span', { text: `${fach.kurzName} – ${fach.name}` });
        name.style.flex = '1';

        const btnEntfernen = item.createEl('button', { text: '✕' }) as HTMLButtonElement;
        btnEntfernen.style.background = 'none';
        btnEntfernen.style.border = 'none';
        btnEntfernen.style.color = 'var(--cockpit-farbe-fehler)';
        btnEntfernen.style.cursor = 'pointer';
        btnEntfernen.onclick = () => {
          this.faecher = this.faecher.filter((f) => f.id !== fach.id);
          rendereListe();
        };
      }
    };
    rendereListe();

    new Setting(container)
      .setName('Fachname')
      .setDesc('z. B. Mathematik')
      .addText((text) => {
        const input = text.inputEl as HTMLInputElement;
        input.placeholder = 'Fachname';
        const btnAdd = container.createEl('button', { text: 'Hinzufügen' }) as HTMLButtonElement;
        btnAdd.addClass('cockpit-button cockpit-button--akzent');
        btnAdd.style.marginTop = '0.5rem';
        btnAdd.onclick = () => {
          const name = input.value.trim();
          if (!name) return;
          const kurz = name.substring(0, 2).toUpperCase();
          const fach: Subject = {
            id: erzeugeId('sub'),
            updatedAt: heuteISO(),
            name,
            kurzName: kurz,
            farbe: this.zufälligeFarbe(),
            lehrkraft: '',
            raum: '',
            art: 'grundkurs',
            flags: [],
            archiviert: false,
            sortIndex: this.faecher.length,
          };
          this.faecher.push(fach);
          input.value = '';
          rendereListe();
        };
      });
  }

  private renderStundenplanSchritt(container: HTMLElement): void {
    const hinweis = container.createEl('p', {
      text: 'Lege fest, wann welche Stunde beginnt und endet. (Vereinfacht: 8 Stunden, 8:00–15:00)',
    });
    hinweis.style.color = 'var(--cockpit-farbe-text-sekundär)';
    hinweis.style.marginBottom = '1rem';

    for (let s = 1; s <= 8; s++) {
      const beginn = 8 + (s - 1);
      const ende = beginn + 1;
      new Setting(container)
        .setName(`${s}. Stunde`)
        .setDesc(`${String(beginn).padStart(2, '0')}:00 – ${String(ende).padStart(2, '0')}:00`)
        .addText((text) => {
          const input = text.inputEl as HTMLInputElement;
          input.type = 'time';
          input.value = `${String(beginn).padStart(2, '0')}:00`;
          // Speichern wird beim Abschluss handled
        });
    }

    // Stundenzeiten speichern
    this.zeiten = [];
    for (let s = 1; s <= 8; s++) {
      const beginn = 8 + (s - 1);
      const ende = beginn + 1;
      this.zeiten.push({
        id: erzeugeId('zeit'),
        updatedAt: heuteISO(),
        stunde: s,
        beginn: `${String(beginn).padStart(2, '0')}:00`,
        ende: `${String(ende).padStart(2, '0')}:00`,
        pauseDanachMinuten: 5,
      });
    }

    // Blöcke: Jedes Fach wird einem Wochentag + Stunde zugeordnet (vereinfacht)
    this.blocker = [];
    let blockIndex = 0;
    for (const fach of this.faecher) {
      const wochentag = 1 + (blockIndex % 5); // Mo-Fr
      const stunde = 1 + Math.floor(blockIndex / 5);
      if (stunde > 8) break;
      this.blocker.push({
        id: erzeugeId('block'),
        updatedAt: heuteISO(),
        wochentag,
        stunde,
        fachId: fach.id,
        raum: '',
      });
      blockIndex++;
    }
  }

  private renderAbschlussSchritt(container: HTMLElement): void {
    const text = container.createEl('p', {
      text: 'Fast fertig! Möchtest du Beispieldaten anlegen? Diese kannst du später mit einem Klick löschen.',
    });
    text.style.color = 'var(--cockpit-farbe-text-sekundär)';
    text.style.marginBottom = '1rem';

    const btnBeispiel = container.createEl('button', {
      text: 'Ja, Beispieldaten anlegen',
    }) as HTMLButtonElement;
    btnBeispiel.addClass('cockpit-button cockpit-button--geister');
    btnBeispiel.onclick = () => {
      this.beispieldatenAnlegen();
      this.speichernUndBeenden();
    };
    container.appendChild(btnBeispiel);

    const btnKeinBeispiel = container.createEl('button', {
      text: 'Nein, leer starten',
    }) as HTMLButtonElement;
    btnKeinBeispiel.addClass('cockpit-button cockpit-button--akzent');
    btnKeinBeispiel.style.marginLeft = '0.75rem';
    btnKeinBeispiel.onclick = () => {
      this.speichernUndBeenden();
    };
    container.appendChild(btnKeinBeispiel);
  }

  private zufälligeFarbe(): string {
    const farben = [
      '#00d4ff', '#00ff88', '#ff6b6b', '#ffd166', '#8338ec', '#3a86ff', '#06d6a0', '#ef476f',
    ];
    return farben[Math.floor(Math.random() * farben.length)];
  }

  private async weiter(container: HTMLElement): Promise<void> {
    if (this.schritt === 0) {
      if (this.faecher.length === 0) {
        alert('Bitte lege mindestens ein Fach an.');
        return;
      }
      this.schritt = 1;
      this.renderSchritt(container);
    } else if (this.schritt === 1) {
      this.schritt = 2;
      this.renderSchritt(container);
    }
  }

  private async speichernUndBeenden(): Promise<void> {
    await this.vault.sicherstelleOrdnerstruktur();

    // Fächer speichern
    for (const fach of this.faecher) {
      await this.vault.schreibeJSON('subjects', fach);
    }

    // Stundenzeiten speichern
    for (const zeit of this.zeiten) {
      await this.vault.schreibeJSON('timetable', zeit);
    }

    // Stundenblöcke speichern
    for (const block of this.blocker) {
      await this.vault.schreibeJSON('timetable', block);
    }

    this.close();
    this.onFinish();
  }

  private beispieldatenAnlegen(): void {
    // Platzhalter – Beispieldaten können hier ergänzt werden
    // Der Nutzer kann sie später löschen
  }
}
