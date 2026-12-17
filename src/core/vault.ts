import { App, TFile } from 'obsidian';
import { erzeugeId, heuteISO } from './ids';

export const OBERSTUFE_ORDNER = 'Oberstufe';
export const UNTERORDNER = [
  'subjects',
  'timetable',
  'calendar',
  'holidays',
  'tasks',
  'learning',
  'diary',
  'grades',
  'export',
  'sync-conflicts',
];

export interface DateiInhalt<T> {
  id: string;
  updatedAt: string;
  [key: string]: unknown;
}

export class OberstufenVault {
  constructor(private app: App) {}

  /** Legt den Oberstufe-Ordner inkl. Unterordner an, falls noch nicht vorhanden. */
  async sicherstelleOrdnerstruktur(): Promise<void> {
    const vault = this.app.vault;
    const existing = await vault.getFolderByPath(OBERSTUFE_ORDNER).catch(() => null);
    if (!existing) {
      await vault.createFolder(OBERSTUFE_ORDNER);
      for (const unter of UNTERORDNER) {
        await vault.createFolder(`${OBERSTUFE_ORDNER}/${unter}`);
      }
    } else {
      for (const unter of UNTERORDNER) {
        const pfad = `${OBERSTUFE_ORDNER}/${unter}`;
        const exists = await vault.getFolderByPath(pfad).catch(() => null);
        if (!exists) {
          await vault.createFolder(pfad);
        }
      }
    }
  }

  /** Pfad zu einer Datei im Unterordner. */
  dateiPfad(unterordner: string, id: string, endung: string = 'json'): string {
    return `${OBERSTUFE_ORDNER}/${unterordner}/${id}.${endung}`;
  }

  /** Liest eine JSON-Datei und parst sie. Gibt null zurück, wenn die Datei nicht existiert. */
  async leseJSON<T>(pfad: string): Promise<T | null> {
    try {
      const file = await this.app.vault.getFileByPath(pfad);
      if (!file) return null;
      const inhalt = await this.app.vault.read(file);
      return JSON.parse(inhalt) as T;
    } catch {
      return null;
    }
  }

  /** Schreibt eine JSON-Datei (erneut oder neu). Fügt id + updatedAt hinzu, falls fehlt. */
  async schreibeJSON<T extends DateiInhalt<any>>(
    unterordner: string,
    daten: Partial<T> & { id?: string }
  ): Promise<T> {
    const id = daten.id || erzeugeId();
    const now = heuteISO();
    const payload: T = {
      ...(daten as T),
      id,
      updatedAt: now,
    } as T;
    const pfad = this.dateiPfad(unterordner, id, 'json');
    const inhalt = JSON.stringify(payload, null, 2);
    const existing = await this.app.vault.getFileByPath(pfad);
    if (existing) {
      await this.app.vault.modify(existing, inhalt);
    } else {
      await this.app.vault.create(pfad, inhalt);
    }
    return payload;
  }

  /** Löscht eine Datei. */
  async loescheDatei(pfad: string): Promise<void> {
    const file = await this.app.vault.getFileByPath(pfad);
    if (file) {
      await this.app.vault.delete(file);
    }
  }

  /** Listet alle JSON-Dateien in einem Unterordner auf und parst sie. */
  async listeOrdner<T extends DateiInhalt<any>>(unterordner: string): Promise<T[]> {
    const pfad = `${OBERSTUFE_ORDNER}/${unterordner}`;
    const dateien: string[] = await this.app.vault.adapter.list(pfad).catch(() => []);
    const ergebnis: T[] = [];
    for (const datei of dateien) {
      if (!datei.endsWith('.json')) continue;
      try {
        const full = `${pfad}/${datei}`;
        const inhalt = await this.app.vault.adapter.read(full);
        ergebnis.push(JSON.parse(inhalt) as T);
      } catch {
        // Fehlerhafte Dateien werden nicht still verworfen – sie landen im Konflikt-Scan
      }
    }
    return ergebnis;
  }

  /** Gibt alle Dateipfade in einem Unterordner zurück. */
  async listePfade(unterordner: string): Promise<string[]> {
    const pfad = `${OBERSTUFE_ORDNER}/${unterordner}`;
    return this.app.vault.adapter.list(pfad).catch(() => []);
  }
}

export function istFehlerhafteJSON(inhalt: string): boolean {
  try {
    JSON.parse(inhalt);
    return false;
  } catch {
    return true;
  }
}
