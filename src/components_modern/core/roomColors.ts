import { getModernColors, modernDarkColors, modernLightColors } from './modernTheme';

/** Your two colors for the room, as #rrggbb. Everything else (buttons, borders, panels, cards) is mixed from them. */
export interface RoomColors {
  /** Buttons, links and selected items. */
  accent?: string;
  /** The page behind the videos. A light color is meant for the light theme, a dark one for the dark theme. */
  background?: string;
}

type Rgb = [number, number, number];
type Palette = Record<string, string>;

const rgbOf = (hex: string | undefined): Rgb | null => {
  const found = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex ?? '');
  return found ? [parseInt(found[1], 16), parseInt(found[2], 16), parseInt(found[3], 16)] : null;
};

const brightness = ([r, g, b]: Rgb): number => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

/** `amount` 0 gives the first color, 1 the second. */
export const mixColors = (first: string, second: string, amount: number): string => {
  const a = rgbOf(first);
  const b = rgbOf(second);
  if (!a || !b) return first;
  return `#${a.map((value, i) => Math.round(value + (b[i] - value) * amount).toString(16).padStart(2, '0')).join('')}`;
};

export const withAlpha = (hex: string, alpha: number): string => {
  const rgb = rgbOf(hex);
  return rgb ? `rgba(${rgb.join(', ')}, ${alpha})` : hex;
};

/** Dark or light text, whichever can be read on `hex`. */
export const textOn = (hex: string): string => {
  const rgb = rgbOf(hex);
  return rgb && brightness(rgb) > 0.5 ? '#0f172a' : '#ffffff';
};

const change = <From, To>(from: Record<string, From>, to: (value: From, name: string) => To): Record<string, To> => {
  const next: Record<string, To> = {};
  Object.keys(from).forEach((name) => { next[name] = to(from[name], name); });
  return next;
};

const darker = (hex: string, amount: number) => mixColors(hex, '#000000', amount);
const lighter = (hex: string, amount: number) => mixColors(hex, '#ffffff', amount);

/** How well two colors can be told apart, from 1 (the same) to 21 (black and white). */
export const contrast = (one: string, two: string): number => {
  const light = (color: string) => {
    const [r, g, b] = (rgbOf(color) ?? [0, 0, 0]).map((part) => {
      const value = part / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [more, less] = [light(one), light(two)].sort((a, b) => b - a);
  return (more + 0.05) / (less + 0.05);
};

/**
 * The frame around the person who speaks: the accent. When it is too close to the room or to the card it lies on, it gets
 * lighter in a dark room and darker in a light one, until the frame is clear to see (3 to 1).
 */
export const speakingColor = (isDarkMode: boolean): string => {
  const { accent, roomBackground, mediaTile } = getModernColors(isDarkMode);
  let line = accent;
  for (let step = 0; step < 12 && Math.min(contrast(line, roomBackground), contrast(line, mediaTile)) < 3; step += 1) {
    line = isDarkMode ? lighter(line, 0.15) : darker(line, 0.15);
  }
  return line;
};

/** What `applyRoomColors` changed, to put it back. */
let replaced: Array<{ palette: Palette; before: Palette }> = [];
let appliedKey = '';
let appliedBy: unknown;
/** From one of our own colors, as `r,g,b`, to the one mixed from yours. Empty while nobody gave a color. */
let mixed = new Map<string, string>();
let painted = new WeakMap<object, object>();

/**
 * Mixes the palette from your colors, for every room in the app. `MediasfuRoom` and the `config` option of the rooms call
 * it before the room draws; without colors it puts the MediaSFU palette back.
 */
export const applyRoomColors = ({ accent, background }: RoomColors = {}, by?: unknown): void => {
  appliedBy = by;
  const key = `${accent ?? ''}|${background ?? ''}`;
  if (key === appliedKey) return;
  replaced.forEach(({ palette, before }) => Object.assign(palette, before));
  replaced = [];
  appliedKey = key;
  mixed = new Map();
  painted = new WeakMap();

  const light: Palette = {};
  const dark: Palette = {};
  if (accent && rgbOf(accent)) {
    const bright = lighter(accent, 0.3);
    // White text sits on some of our blue buttons: a very light accent is taken darker there.
    let strong = accent;
    while (brightness(rgbOf(strong)!) > 0.55) strong = darker(strong, 0.1);
    Object.assign(light, {
      accent, accentFill: accent, onAccent: textOn(accent), accentAlt: darker(accent, 0.12),
      accentSoft: withAlpha(accent, 0.12), borderStrong: withAlpha(accent, 0.28),
      mediaTile: mixColors(modernLightColors.roomBackground, accent, 0.07), mediaTileAlt: mixColors(modernLightColors.roomBackground, accent, 0.07),
    });
    Object.assign(dark, {
      accent: bright, accentFill: accent, onAccent: textOn(accent), accentAlt: lighter(accent, 0.38),
      accentSoft: withAlpha(bright, 0.18), borderStrong: withAlpha(bright, 0.38),
    });
    ['37,99,235', '0,123,255', '124,58,237', '139,92,246', '99,102,241', '15,118,110', '59,130,246'].forEach((ours) => mixed.set(ours, strong));
    ['29,78,216', '0,86,179'].forEach((ours) => mixed.set(ours, darker(strong, 0.12)));
    ['96,165,250', '56,189,248', '168,85,247', '45,212,191', '147,197,253', '34,211,238'].forEach((ours) => mixed.set(ours, bright));
    mixed.set('13,148,136', accent);
    mixed.set('8,145,178', accent);
    mixed.set('219,234,254', lighter(accent, 0.8));
  }
  const page = rgbOf(background);
  if (background && page && brightness(page) > 0.5) {
    const tile = accent && rgbOf(accent) ? mixColors(background, accent, 0.07) : darker(background, 0.04);
    Object.assign(light, {
      roomBackground: background, roomSurface: background, surface: withAlpha(background, 0.96),
      surfaceMuted: darker(background, 0.05), mediaTile: tile, mediaTileAlt: tile,
    });
    mixed.set('248,250,252', background);
    mixed.set('241,245,249', darker(background, 0.03));
    mixed.set('226,232,240', darker(background, 0.07));
  } else if (background && page) {
    const raised = (amount: number) => lighter(background, amount);
    Object.assign(dark, {
      roomBackground: background, roomSurface: background, surface: withAlpha(background, 0.96),
      surfaceStrong: raised(0.07), surfaceMuted: raised(0.15), mediaTile: raised(0.04), mediaTileAlt: raised(0.04),
    });
    mixed.set('15,23,42', background);
    mixed.set('2,6,23', darker(background, 0.3));
    mixed.set('17,24,39', raised(0.03));
    mixed.set('30,41,59', raised(0.07));
    mixed.set('51,65,85', raised(0.15));
  }

  ([[modernLightColors, light], [modernDarkColors, dark]] as Array<[Palette, Palette]>).forEach(([palette, next]) => {
    if (!Object.keys(next).length) return;
    replaced.push({ palette, before: change(next, (_, name) => palette[name]) });
    Object.assign(palette, next);
  });
};

/** True while a room has an accent of yours. */
export const hasOwnAccent = (): boolean => mixed.has('37,99,235');

/** A room that goes away takes its colors with it, unless a newer room already brought its own. */
export const releaseRoomColors = (by: unknown): void => {
  if (appliedBy === by) applyRoomColors();
};

/** One of our fixed colors, in the mix of the room. Without your colors the same text comes back. */
export const paint = (color: string): string => {
  if (!mixed.size) return color;
  const hex = rgbOf(color);
  if (hex) return mixed.get(hex.join(',')) ?? color;
  const parts = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(color);
  const next = parts && mixed.get(parts.slice(1, 4).join(','));
  return next ? withAlpha(next, Number(parts[4] ?? 1)) : color;
};

/** Our dark and light surfaces. As the color of a text they mean "readable", not "surface". */
const SURFACES = /^#(0f172a|1e293b|334155|111827|020617|f8fafc|f1f5f9|e2e8f0)$/i;

/** `paint` for a whole style sheet. Without your colors the same sheet comes back. */
export const paintStyles = <T extends object>(sheet: T): T => {
  if (!mixed.size) return sheet;
  const done = painted.get(sheet);
  if (done) return done as T;
  const next = change(sheet as Record<string, Record<string, unknown>>, (style) =>
    change(style, (value, key) => (typeof value === 'string' && (/^(background|border\w*)Color$/.test(key) || (key === 'color' && !SURFACES.test(value))) ? paint(value) : value)),
  ) as T;
  painted.set(sheet, next);
  return next;
};
