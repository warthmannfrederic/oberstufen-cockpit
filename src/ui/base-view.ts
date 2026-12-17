import { App, ItemView, WorkspaceLeaf } from 'obsidian';

export const COCKPIT_VIEW_TYPE = 'oberstufen-cockpit-view';

export abstract class CockpitView extends ItemView {
  protected app: App;
  protected container: HTMLElement;
  protected seitenContainer: HTMLElement;

  constructor(leaf: WorkspaceLeaf, app: App) {
    super(leaf);
    this.app = app;
  }

  getViewType(): string {
    return COCKPIT_VIEW_TYPE;
  }

  getDisplayText(): string {
    return 'Oberstufen-Cockpit';
  }

  getIcon(): string {
    return 'layout';
  }

  onOpen(): void {
    this.container = this.containerEl.children[1] as HTMLElement; // .view-content
    this.container.empty();
    this.container.addClass('cockpit-app');

    // Ambient-Hintergrund
    const ambient = document.createElement('div');
    ambient.className = 'cockpit-ambient';
    this.container.prepend(ambient);

    const raster = document.createElement('div');
    raster.className = 'cockpit-raster';
    this.container.prepend(raster);

    const schimmer = document.createElement('div');
    schimmer.className = 'cockpit-metallschimmer';
    this.container.prepend(schimmer);

    this.seitenContainer = document.createElement('div');
    this.seitenContainer.className = 'cockpit-inhalt';
    this.container.appendChild(this.seitenContainer);

    this.render();
  }

  onClose(): void {
    // View wird geschlossen – nichts Besonderes nötig
  }

  onResize(): void {
    // Resize-Handling für Diagramme etc. kann hier eingebunden werden
  }

  /** Rendert die Navigationsleiste (auf Mobile) */
  protected renderNavigation(aktiv: string): void {
    // Navigation wird vom Haupt-Container (main.ts) gesteuert, nicht hier
  }

  /** Hilfsfunktion: Abschnitt rendern */
  protected abschnitt(titel: string, untertitel?: string): HTMLElement {
    const section = document.createElement('section');
    section.className = 'cockpit-mb-2';

    if (titel) {
      const h = document.createElement('h2');
      h.className = 'cockpit-titel';
      h.textContent = titel;
      section.appendChild(h);
    }
    if (untertitel) {
      const p = document.createElement('p');
      p.className = 'cockpit-untertitel';
      p.textContent = untertitel;
      section.appendChild(p);
    }

    this.seitenContainer.appendChild(section);
    return section;
  }

  protected seite(id: string): HTMLElement {
    const seite = document.createElement('div');
    seite.id = `cockpit-seite-${id}`;
    seite.className = 'cockpit-seite';
    this.seitenContainer.appendChild(seite);
    return seite;
  }

  protected setzeSeiteAktiv(id: string): void {
    this.seitenContainer.querySelectorAll('.cockpit-seite').forEach((el) => {
      el.classList.remove('cockpit-seite--aktiv');
    });
    const aktiv = this.seitenContainer.querySelector(`#cockpit-seite-${id}`);
    if (aktiv) {
      aktiv.classList.add('cockpit-seite--aktiv');
    }
  }

  abstract render(): void;
}
