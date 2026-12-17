import { App, EventRef, TFile } from 'obsidian';

export class ExternalChangeWatcher {
  private refs: EventRef[] = [];
  private callbacks: Array<() => void> = [];
  private lastModify = new Map<string, number>();

  constructor(private app: App) {}

  onChange(callback: () => void): void {
    this.callbacks.push(callback);
  }

  aktivieren(): void {
    const vault = this.app.vault;
    const onModify = (file: TFile) => {
      const last = this.lastModify.get(file.path) ?? 0;
      // Debounce: nur wenn sich der Zeitstempel wirklich geändert hat
      if (file.stat.mtime !== last) {
        this.lastModify.set(file.path, file.stat.mtime);
        this.callbacks.forEach((cb) => cb());
      }
    };

    this.refs.push(vault.on('modify', onModify));
    this.refs.push(vault.on('rename', () => this.callbacks.forEach((cb) => cb())));
    this.refs.push(vault.on('delete', () => this.callbacks.forEach((cb) => cb())));
  }

  deaktivieren(): void {
    for (const ref of this.refs) {
      this.app.vault.off(ref);
    }
    this.refs = [];
  }
}
