/**
 * Sizes and rules from the Shirt Image Spec (Epic Sports ticket 968876, Nov 13, 2026) and the Team Logo and Icon
 * Spec. Change them here and the new-design dialog, export presets and export checks follow.
 */
export const DEFAULT_DPI = 300

/** Epic Sports' limits for a chest print, in pixels at 300 DPI */
export const EPIC = {
  maxSide: 3300, // 11 in, either direction
  minLongSide: 1500, // Epic's floor; never a target
  goodLongSide: 2250, // warn below this
  maxInks: 3,
  /** Colors under this share of the art are antialiasing, not inks */
  inkMinShare: 0.005,
}

/**
 * Every shirt design's canvas: 11 × 11 in at 300 DPI, Epic's whole chest print area (Jared, Nov 14, 2026). The preview
 * puts its top edge at the top of the print area. Art can be smaller than the canvas, since exports trim to the art.
 */
export const SHIRT_CANVAS = { width: 3300, height: 3300, dpi: 300 }

export interface CanvasPreset {
  id: string
  name: string
  use: string
  width: number
  height: number
  dpi: number
}

/**
 * A helmet decal's canvas: 4 × 4 in at 300 DPI, room for any sticker a batting helmet takes. No printer's spec is
 * behind it yet; decal exports trim to the art and print at the size picked in helmet decal mode.
 */
export const DECAL_CANVAS = { width: 1200, height: 1200, dpi: 300 }

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'shirt', name: 'T-shirt', use: "Epic's full chest print area. Exports trim to the art.", ...SHIRT_CANVAS },
  { id: 'decal', name: 'Helmet decal', use: 'A sticker for a batting helmet. Opens in helmet decal mode.', ...DECAL_CANVAS },
  { id: 'logo', name: 'Primary logo', use: 'OTC Sports team page, 1600 px wide', width: 1600, height: 800, dpi: 72 },
  { id: 'icon', name: 'Square icon', use: '2D Sports and GameChanger, 600 × 600', width: 600, height: 600, dpi: 72 },
]

export type ExportTarget = 'shirt' | 'logo' | 'icon' | 'decal' | 'custom'

export interface ExportSettings {
  target: ExportTarget
  /** For 'custom' */
  dpi: number
  widthPx: number
  /** 'document' keeps the pixels as they are */
  sizeMode: 'document' | 'width'
  resample: 'hard' | 'smooth'
  background: 'transparent' | 'shirt' | 'board' | 'custom'
  customBackground: string
  trim: boolean
  /** Extra files for the Epic package */
  includeMockup: boolean
  includeColors: boolean
  includeProject: boolean
}

export const DEFAULT_EXPORT: ExportSettings = {
  target: 'shirt',
  dpi: DEFAULT_DPI,
  widthPx: 2700,
  sizeMode: 'document',
  resample: 'hard',
  background: 'transparent',
  customBackground: '#FFFFFF',
  trim: true,
  includeMockup: true,
  includeColors: true,
  includeProject: true,
}

export interface TargetInfo {
  name: string
  goesTo: string
  /**
   * What the export does to the art's size. 'inches' keeps every pixel and writes the DPI that prints the art's
   * longest side at the decal size picked in helmet decal mode.
   */
  sizing: { kind: 'keep' } | { kind: 'width'; width: number; pad: number } | { kind: 'square'; size: number; pad: number }
    | { kind: 'inches' }
  dpi: number | null
  /** The site's background, for the check preview */
  previewBg: string
  /** File name suffix */
  suffix: (w: number, h: number) => string
}

export const TARGETS: Record<Exclude<ExportTarget, 'custom'>, TargetInfo> = {
  shirt: {
    name: 'Shirt print', goesTo: 'Epic Sports upload', sizing: { kind: 'keep' }, dpi: 300, previewBg: '#4B5320',
    suffix: () => '300dpi',
  },
  logo: {
    name: 'Primary logo', goesTo: 'OTC Sports team page', sizing: { kind: 'width', width: 1600, pad: 40 }, dpi: null,
    previewBg: '#FFFFFF', suffix: (w) => `logo-${w}`,
  },
  icon: {
    name: 'Square icon', goesTo: '2D Sports and GameChanger', sizing: { kind: 'square', size: 600, pad: 30 },
    dpi: null, previewBg: '#E8E8E8', suffix: (w) => `icon-${w}`,
  },
  decal: {
    name: 'Helmet decal', goesTo: 'Sticker printer', sizing: { kind: 'inches' }, dpi: null, previewBg: '#212228',
    suffix: () => 'decal',
  },
}

/** Sticker printers ask for art at 300 DPI or better at its printed size */
export const DECAL_GOOD_DPI = 300

/** team-design-colorway: lowercase with hyphens */
export function slug(...parts: string[]): string {
  return parts
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'design'
}
