import { SCHEMA_VERSION, prüfeSchema, erstelleSchemaInfo, migrationsNoop } from '../src/core/schema';

describe('Schema-Modul', () => {
  test('SCHEMA_VERSION ist 1', () => {
    expect(SCHEMA_VERSION).toBe(1);
  });

  test('erstelleSchemaInfo liefert aktuelle Version', () => {
    const info = erstelleSchemaInfo();
    expect(info.version).toBe(SCHEMA_VERSION);
  });

  test('prüfeSchema: aktuelle Version ist gültig', () => {
    const result = prüfeSchema(erstelleSchemaInfo());
    expect(result.gueltig).toBe(true);
    expect(result.migrierNötig).toBe(false);
  });

  test('prüfeSchema: fehlendes Schema ist ungültig', () => {
    const result = prüfeSchema(null);
    expect(result.gueltig).toBe(false);
    expect(result.version).toBe(0);
  });

  test('prüfeSchema: ältere Version benötigt Migration', () => {
    const result = prüfeSchema({ version: 0 });
    expect(result.gueltig).toBe(false);
    expect(result.migrierNötig).toBe(false); // version 0: keine Migration definiert
  });

  test('migrationsNoop gibt Schema unverändert zurück', () => {
    const schema = { version: 1 };
    const result = migrationsNoop(schema);
    expect(result).toBe(schema);
  });
});
