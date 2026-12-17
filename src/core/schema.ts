// Schema-Version und Migrationen
// Reine Logik, keine UI-Abhängigkeit. Getestet.

export const SCHEMA_VERSION = 1;

export interface SchemaInfo {
  version: number;
  migriertAm?: string;
}

export function erstelleSchemaInfo(): SchemaInfo {
  return { version: SCHEMA_VERSION };
}

export function migrationsNoop(_schema: SchemaInfo): SchemaInfo {
  // Noch keine Migrationen nötig – Platzhalter für spätere Versionen
  return _schema;
}

export function prüfeSchema(schema: SchemaInfo | null): { gueltig: boolean; version: number; migrierNötig: boolean } {
  const version = schema?.version ?? 0;
  return {
    gueltig: version === SCHEMA_VERSION,
    version,
    migrierNötig: version > 0 && version < SCHEMA_VERSION,
  };
}
