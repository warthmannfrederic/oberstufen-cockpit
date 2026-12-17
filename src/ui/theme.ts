// Design-Tokens für Oberstufen-Cockpit
// Futuristisch, premium, dunkel – eigene Ansicht unabhängig vom Obsidian-Theme

export const DESIGN_TOKENS = {
  // Farben
  farbeHintergrund: '#050a14',      // fast schwarzes Nachtblau
  farbeOberfläche: '#0b1626',       // Karten-Hintergrund
  farbeAkzent: '#00d4ff',           // Chromblau
  farbeAkzentDunkel: '#0099cc',
  farbeText: '#e8f0fb',
  farbeTextSekundär: '#9fb3c8',
  farbeRand: '#1e3a5f',
  farbeSchatten: 'rgba(0, 212, 255, 0.15)',

  // Semantische Farben
  farbeErfolg: '#22c55e',
  farbeWarnung: '#f59e0b',
  farbeFehler: '#ef4444',
  farbeInfo: '#00d4ff',

  // Ampel (Lern-Tracker)
  ampelUnsicher: '#ef4444',
  ampelGehtSo: '#f59e0b',
  ampelSitzt: '#22c55e',

  // Breakpoints
  breakpointMobile: '768px',
  breakpointTablet: '1024px',

  // Touch
  touchZielMin: '44px',

  // Animation
  dauerSchnell: '200ms',
  dauerMittel: '400ms',
  dauerLangsam: '800ms',
  easing: 'cubic-bezier(0.23, 1, 0.32, 1)',

  // Border radius
  radiusKarte: '16px',
  radiusButton: '12px',

  // Z-Index
  zModal: 100,
  zBanner: 200,
};

export type FarbToken = keyof typeof DESIGN_TOKENS;

export function cssVariablen(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(DESIGN_TOKENS)) {
    vars[`--cockpit-${key}`] = value;
  }
  return vars;
}
