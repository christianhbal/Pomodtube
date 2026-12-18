export const colors = {
  // Blanco con un leve tinte celeste, como una hoja de Word.
  bg: '#F4F8FD',
  surface: '#FFFFFF',
  surfaceAlt: '#E8F1FB',
  border: '#D3E1F0',
  text: '#1F2A37',
  muted: '#5F7186',
  // Azules tranquilos, sin saturación agresiva.
  focus: '#2F6FB2',
  short: '#3E9C8F',
  long: '#5A7FC0',
  // Texto sobre botones de acento.
  onAccent: '#FFFFFF',
  // Errores suaves.
  danger: '#B85C5C',
  // Fondo del reproductor: oscuro para que el video contraste.
  videoBg: '#0F0D0B',
} as const;

export const radius = {
  sm: 10,
  md: 16,
  pill: 999,
} as const;

/**
 * Tema vidrio oscuro para todas las pantallas sobre el fondo de lluvia.
 * Mantiene la misma lectura que Home: paneles translúcidos, texto claro y
 * azul/menta como acentos.
 */
export const glass = {
  panel: 'rgba(7, 16, 28, 0.62)',
  panelStrong: 'rgba(7, 16, 28, 0.76)',
  panelSoft: 'rgba(10, 22, 38, 0.46)',
  field: 'rgba(255, 255, 255, 0.07)',
  fieldStrong: 'rgba(255, 255, 255, 0.11)',
  border: 'rgba(255, 255, 255, 0.13)',
  borderSoft: 'rgba(255, 255, 255, 0.09)',
  borderStrong: 'rgba(255, 255, 255, 0.24)',
  text: '#F4F9FF',
  textSoft: 'rgba(244, 249, 255, 0.80)',
  muted: 'rgba(227, 238, 249, 0.62)',
  faint: 'rgba(227, 238, 249, 0.45)',
  accent: '#9CCBFF',
  accentSoft: '#B9CDF8',
  accentStrong: '#3B7DC6',
  mint: '#82E0D2',
  mintStrong: '#3E8F86',
  danger: '#FF9C9C',
  dangerStrong: '#D46B6B',
  shadow: '#000000',
} as const;
