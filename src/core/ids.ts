// Stabile ID-Generierung (zeitbasiert + Zufall, kollisionstolerant)

const zeichen = 'abcdefghijkmnpqrstuvwxyz23456789'; // ohne verwirrende Zeichen

export function erzeugeId(prefix: string = 'obj'): string {
  const ts = Date.now().toString(36);
  const zufall = Array.from({ length: 6 }, () => zeichen[Math.floor(Math.random() * zeichen.length)]).join('');
  return `${prefix}_${ts}${zufall}`;
}

export function heuteISO(): string {
  return new Date().toISOString();
}

export function datumISO(date: Date = new Date()): string {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD
}
