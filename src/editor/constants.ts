// Modernist palette (see design token table in the doc page).
export const ACC = '#ec3013';
export const ACC1 = '#fff2ef';
export const ACC7 = '#ae1800';
export const BAD = '#7c1405';
export const INK = '#201e1d';
export const INK2 = '#605d5d';
export const LINE = 'rgba(32,30,29,0.4)';
export const POS = '#1f6b43';
export const POSB = '#e3f0e7';
export const WRN = '#8a5200';
export const WRNB = '#fbecd0';
export const BG = '#f3f2f2';
export const MUTED = '#eae9e9';
export const LOCKED = '#7d7979';
export const DISABLED = '#bab6b6';

/** Alternating parcel fills, picked by parcel number. */
export const FILLS = ['#f8f6f6', '#f0eeee', '#f5f3f2'];

/** Selectable parcel colours (light enough for labels and the background image to stay readable). */
export const PARCEL_COLORS: { name: string; hex: string }[] = [
  { name: 'Kırmızı', hex: '#f4b6a8' },
  { name: 'Turuncu', hex: '#f7cc9a' },
  { name: 'Sarı', hex: '#f3e39a' },
  { name: 'Yeşil', hex: '#b7dcae' },
  { name: 'Turkuaz', hex: '#a9dcd6' },
  { name: 'Mavi', hex: '#aecbee' },
  { name: 'Mor', hex: '#cbbdee' },
  { name: 'Pembe', hex: '#efb9d3' },
  { name: 'Gri', hex: '#cfcccc' },
];
export const isParcelColor = (v: unknown): v is string => typeof v === 'string' && PARCEL_COLORS.some((c) => c.hex === v);
/** Base fill of a parcel: its colour, or the alternating grey. */
export const parcelFill = (p: { num: number; color?: string }) => (isParcelColor(p.color) ? p.color : FILLS[p.num % 3]);

export const SHADOW_SM = '0 1px 2px rgba(45,43,43,0.14)';
export const SHADOW_MD = '0 3px 10px rgba(45,43,43,0.16)';
export const SHADOW_LG = '0 12px 32px rgba(45,43,43,0.22)';

/** Minimum parcel area in m². */
export const MIN_AREA = 60;
export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 40;
