import { App, Plugin, PluginSettingTab, Setting, View, WorkspaceLeaf } from 'obsidian';
import { CockpitView, COCKPIT_VIEW_TYPE } from './src/ui/base-view';
import { FachListeView, VIEW_FACH_LISTE } from './src/ui/views/fach-liste';
import { NotenListeView, VIEW_NOTEN } from './src/ui/views/noten-liste';
import { StundenplanView, VIEW_STUNDENPLAN } from './src/ui/views/stundenplan';
import { KalenderView, VIEW_KALENDER } from './src/ui/views/kalender';
import { AufgabenView, VIEW_AUFGABEN } from './src/ui/views/aufgaben';
import { LernTrackerView, VIEW_LERNTRACKER } from './src/ui/views/lerntracker';
import { DashboardView, VIEW_DASHBOARD } from './src/ui/views/dashboard';
import { WizardModal } from './src/ui/wizard';
import { OberstufenVault } from './src/core/vault';
import { ExternalChangeWatcher } from './src/core/events';
import { prüfeSchema, erstelleSchemaInfo, SCHEMA_VERSION } from './src/core/schema';
import { DESIGN_TOKENS } from './src/ui/theme';

// Sichtbare View-Typen (werden nach und nach ergänzt)
export const VIEW_DASHBOARD = 'dashboard';
export const VIEW_STUNDENPLAN = 'stundenplan';
export const VIEW_KALENDER = 'kalender';
export const VIEW_AUFGABEN = 'aufgaben';
export const VIEW_LERNTRACKER = 'lerntracker';
export const VIEW_TAGEBUCH = 'tagebuch';
export const VIEW_NOTEN = 'noten';
export const VIEW_PROGNOSE = 'prognose';
export const VIEW_EXPORT = 'export';
export const VIEW_EINSTELLUNGEN = 'einstellungen';
export const VIEW_KONFLIKTE = 'konflikte';

export interface OberstufenSettings {
  schemaVersion: number;
  schuljahr: string;
  aktuellesHalbjahr: string;
  icsErinnerungTage: number[];
  effekteReduziert: boolean;
  farbePrimar: string;
  farbeAkzent: string;
}

const DEFAULT_SETTINGS: OberstufenSettings = {
  schemaVersion: SCHEMA_VERSION,
  schuljahr: '2027/28',
  aktuellesHalbjahr: '12/1',
  icsErinnerungTage: [7, 1],
  effekteReduziert: false,
  farbePrimar: DESIGN_TOKENS.farbeHintergrund,
  farbeAkzent: DESIGN_TOKENS.farbeAkzent,
};

export default class OberstufenCockpitPlugin extends Plugin {
  settings: OberstufenSettings = DEFAULT_SETTINGS;
  vaultHelper: OberstufenVault | null = null;
  changeWatcher: ExternalChangeWatcher | null = null;
  aktiveView: string | null = null;

  async onload(): Promise<void> {
    console.log('[Oberstufen-Cockpit] Plugin lädt…');

    // 1. Einstellungen laden
    await this.loadSettings();

    // 2. Vault-Struktur sicherstellen
    this.vaultHelper = new OberstufenVault(this.app);
    await this.vaultHelper.sicherstelleOrdnerstruktur();

    // 4. Schema prüfen
    const schema = await this.vaultHelper.leseJSON<{ version: number }>('Oberstufe/schema.json');
    const prüfung = prüfeSchema(schema ?? null);
    if (!prüfung.gueltig) {
      console.warn('[Oberstufen-Cockpit] Schema-Version abweichend:', prüfung);
      // Migration würde hier aufgerufen
      await this.vaultHelper.schreibeJSON('meta', erstelleSchemaInfo() as any);
    }

    // 5. External-Change-Watcher aktivieren (Sync erkennen)
    this.changeWatcher = new ExternalChangeWatcher(this.app);
    this.changeWatcher.onChange(() => {
      console.log('[Oberstufen-Cockpit] Externe Änderung erkannt – Ansicht aktualisieren');
      this.aktualisiereAktiveView();
    });
    this.changeWatcher.aktivieren();

    // 6. Views registrieren
    this.registerView(VIEW_FACH_LISTE, (leaf) => new FachListeView(leaf, this.app));
    this.registerView(VIEW_NOTEN, (leaf) => new NotenListeView(leaf, this.app));
    this.registerView(VIEW_STUNDENPLAN, (leaf) => new StundenplanView(leaf, this.app));
    this.registerView(VIEW_KALENDER, (leaf) => new KalenderView(leaf, this.app));
    this.registerView(VIEW_AUFGABEN, (leaf) => new AufgabenView(leaf, this.app));
    this.registerView(VIEW_LERNTRACKER, (leaf) => new LernTrackerView(leaf, this.app));
    this.registerView(VIEW_DASHBOARD, (leaf) => new DashboardView(leaf, this.app));
    // Alle Views registriert
    // this.registerView(VIEW_DASHBOARD, (leaf) => new DashboardView(leaf, this.app));
    // ...

    // 7. Command: Cockpit öffnen (Dashboard, bei Erststart Wizard)
    this.addCommand({
      id: 'oberstufen-cockpit-oeffnen',
      name: 'Oberstufen-Cockpit öffnen',
      callback: () => this.oeffneCockpit(VIEW_DASHBOARD),
    });

    // 8. Command: Fächer verwalten
    this.addCommand({
      id: 'oberstufen-cockpit-faecher',
      name: 'Fächer verwalten',
      callback: () => this.oeffneCockpit(VIEW_FACH_LISTE),
    });

    // 9. Command: Stundenplan
    this.addCommand({
      id: 'oberstufen-cockpit-stundenplan',
      name: 'Stundenplan',
      callback: () => this.oeffneCockpit(VIEW_STUNDENPLAN),
    });

    // 10. Command: Kalender
    this.addCommand({
      id: 'oberstufen-cockpit-kalender',
      name: 'Kalender',
      callback: () => this.oeffneCockpit(VIEW_KALENDER),
    });

    // 11. Command: Hausaufgaben & Abgaben
    this.addCommand({
      id: 'oberstufen-cockpit-aufgaben',
      name: 'Hausaufgaben & Abgaben',
      callback: () => this.oeffneCockpit(VIEW_AUFGABEN),
    });

    // 12. Command: Lern-Tracker
    this.addCommand({
      id: 'oberstufen-cockpit-lerntracker',
      name: 'Lern-Tracker',
      callback: () => this.oeffneCockpit(VIEW_LERNTRACKER),
    });

    // 9. SettingTab
    this.addSettingTab(new OberstufenSettingTab(this.app, this));

    // 10. Ribbon-Icon (Sidebar)
    this.addRibbonIcon('layout', 'Oberstufen-Cockpit', () => this.oeffneCockpit(VIEW_DASHBOARD));

    // 11. Workspace-Ready: wenn bereits eine Cockpit-View offen ist, Styles anwenden
    this.app.workspace.onLayoutReady(() => {
      this.wendeDesignAn();
    });
  }

  onunload(): void {
    console.log('[Oberstufen-Cockpit] Plugin entladen');
    this.changeWatcher?.deaktivieren();
    this.app.workspace.detachLeavesOfType(COCKPIT_VIEW_TYPE);
    this.app.workspace.detachLeavesOfType(VIEW_FACH_LISTE);
  }

  async loadSettings(): Promise<void> {
    const daten = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...daten };
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.wendeDesignAn();
  }

  private wendeDesignAn(): void {
    document.documentElement.style.setProperty('--cockpit-farbe-hintergrund', this.settings.farbePrimar);
    document.documentElement.style.setProperty('--cockpit-farbe-akzent', this.settings.farbeAkzent);
    if (this.settings.effekteReduziert) {
      document.documentElement.classList.add('cockpit-reduziert');
    } else {
      document.documentElement.classList.remove('cockpit-reduziert');
    }
  }

  /** Prüft, ob bereits Fächer im Vault existieren. */
  private async faecherExistieren(): Promise<boolean> {
    if (!this.vaultHelper) return false;
    const faecher = await this.vaultHelper.listeOrdner<{ id: string }>('subjects');
    return faecher.length > 0;
  }

  /** Öffnet das Cockpit – beim ersten Start den Wizard, danach das Dashboard. */
  async oeffneCockpit(viewType: string = VIEW_DASHBOARD): Promise<void> {
    const erstStart = !(await this.faecherExistieren());

    if (erstStart) {
      const wizard = new WizardModal(this.app, async () => {
        // Nach dem Wizard: Dashboard öffnen
        const leaf = this.app.workspace.getRightLeaf(false);
        await leaf.setViewState({ type: VIEW_DASHBOARD, state: {} });
        this.app.workspace.revealLeaf(leaf);
        this.aktiveView = VIEW_DASHBOARD;
      });
      wizard.open();
      return;
    }

    // Prüfen, ob die View bereits offen ist
    const existingLeaf = this.app.workspace.getLeavesOfType(viewType)[0];
    if (existingLeaf) {
      this.app.workspace.revealLeaf(existingLeaf);
      this.aktiveView = viewType;
      return;
    }

    // Neue Leaf erstellen
    const leaf = this.app.workspace.getRightLeaf(false);
    await leaf.setViewState({ type: viewType, state: {} });
    this.app.workspace.revealLeaf(leaf);
    this.aktiveView = viewType;
  }

  private aktualisiereAktiveView(): void {
    if (!this.aktiveView) return;
    const leaves = this.app.workspace.getLeavesOfType(this.aktiveView);
    for (const leaf of leaves) {
      const view = leaf.view as CockpitView;
      if (view && typeof (view as any).render === 'function') {
        (view as any).render();
      }
    }
  }

  getViewTypeForCommand(id: string): string {
    return VIEW_FACH_LISTE;
  }
}

/**
 * Einstellungen-Tab (minimal für Etappe 1, wächst mit).
 */
class OberstufenSettingTab extends PluginSettingTab {
  plugin: OberstufenCockpitPlugin;

  constructor(app: App, plugin: OberstufenCockpitPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Oberstufen-Cockpit – Einstellungen' });

    new Setting(containerEl)
      .setName('Schuljahr')
      .setDesc('Aktuelles Qualifikationsjahr (z. B. 2027/28)')
      .addText((text) =>
        text.setValue(this.plugin.settings.schuljahr).onChange(async (wert) => {
          this.plugin.settings.schuljahr = wert;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName('Aktuelles Halbjahr')
      .setDesc('z. B. 12/1, 12/2, … 13/2')
      .addText((text) =>
        text.setValue(this.plugin.settings.aktuellesHalbjahr).onChange(async (wert) => {
          this.plugin.settings.aktuellesHalbjahr = wert;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName('.ics-Erinnerungen (Tage vorher)')
      .setDesc('Standard: 7 Tage und 1 Tag vorher')
      .addText((text) =>
        text
          .setValue(this.plugin.settings.icsErinnerungTage.join(', '))
          .onChange(async (wert) => {
            try {
              this.plugin.settings.icsErinnerungTage = wert
                .split(',')
                .map((s) => parseInt(s.trim(), 10))
                .filter((n) => !isNaN(n));
            } catch {
              // ignorieren
            }
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Effekte reduzieren')
      .setDesc('Animationen und Hintergrundeffekte deaktivieren (barrierefrei / Leistung)')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.effekteReduziert)
          .onChange(async (wert) => {
            this.plugin.settings.effekteReduziert = wert;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Akzentfarbe')
      .setDesc('Chromblau-Akzent des Plugins')
      .addText((text) =>
        text.setValue(this.plugin.settings.farbeAkzent).onChange(async (wert) => {
          this.plugin.settings.farbeAkzent = wert;
          await this.plugin.saveSettings();
        })
      );
  }
}
