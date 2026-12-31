/** Colours and sizes of the login and register screens. Always light, also when the phone is dark. */
export const auth = {
  teal: '#0E6E85',
  waves: ['#C9F0F5', '#6ED0DC', '#229BB0', '#0E6E85'], // back to front
  canvas: '#F8FCFD',
  surface: '#FFFFFF',
  border: '#E2EEF1',
  fab: '#007BFF',
  text: '#0F2A33',
  textSecondary: '#5A717A',
  /** Too pale for text. Icons and borders only. */
  muted: '#8FA3AC',
  track: '#EAF3F6',
  shield: '#0A7A43',
  error: '#C62828',
  scrim: 'rgba(15, 42, 51, 0.45)',
} as const;

export const softShadow = { boxShadow: '0 2px 10px rgba(14, 110, 133, 0.10)' } as const;

export const DEMO_OTP = '123456';
