/**
 * Helmet decal mode: sticker art shown on a plain helmet color, or on a photo of the batting helmet it goes on.
 * Everything about the helmet lives here: its colors, its photo and where a decal sits on it.
 */
import type { Studio } from './shirt'

export interface HelmetSwatch {
  name: string
  hex: string
}

/**
 * Champro HXE Matte (HXEM), the 17 solid colors on champrosports.com (Dec 2026). Each hex is fitted so the recolored
 * photo matches Champro's own photo of that color, so they are the colors as lit in a studio: Black is a
 * soft black and White a hair off white, like the helmets in the photos.
 */
export const HELMET_COLORS: HelmetSwatch[] = [
  { name: 'Black', hex: '#212228' },
  { name: 'Graphite', hex: '#585E68' },
  { name: 'White', hex: '#F2F3F7' },
  { name: 'Navy', hex: '#1E273D' },
  { name: 'Royal', hex: '#0040A9' },
  { name: 'Light Blue', hex: '#70BAE0' },
  { name: 'Teal', hex: '#006C94' },
  { name: 'Purple', hex: '#191D68' },
  { name: 'Maroon', hex: '#632334' },
  { name: 'Cardinal', hex: '#C3404A' },
  { name: 'Scarlet', hex: '#F4192C' },
  { name: 'Orange', hex: '#EA5117' },
  { name: 'Knoxville Orange', hex: '#FE9F17' },
  { name: 'Gold', hex: '#FED12B' },
  { name: 'Vegas Gold', hex: '#FDD793' },
  { name: 'Kelly Green', hex: '#00AF77' },
  { name: 'Forest Green', hex: '#176246' },
]

/** What the swatches are, for the picker */
export const HELMET_COLORS_FROM = 'Champro HXE Matte'
export const DEFAULT_HELMET_COLOR = HELMET_COLORS[0].hex

export function helmetColorName(hex: string): string | undefined {
  const h = hex.toUpperCase()
  return HELMET_COLORS.find((c) => c.hex === h)?.name
}

/*
 * The helmet photo: Champro's front view of the HXE Matte, a size Large (hat 6 7/8 to 7 1/2), looking at the forehead
 * where the decal goes, with a margin added around it. The graphite photo gives every layer, all in the same frame, and
 * Champro's scarlet and gold photos say which parts are shell (public/helmet/hxe, built by helmet-mockup-build.py in
 * the project's files):
 * - studio.jpg, a made-up gray studio sweep with the helmet's shadow and no helmet
 * - shade.webp, the shell's shading as gray (multiply), with the helmet's outline in its alpha
 * - light.webp, the matte sheen (screen), which makes a dark helmet look lit instead of flat
 * - trim.webp, what doesn't take the helmet color: the padding, liner and size label inside, drawn on top
 * The helmet itself is the chosen color, cut out with shade.webp's alpha. Recolored this way it matches Champro's
 * front photos of every color.
 */
const DIR = `${import.meta.env.BASE_URL}helmet/hxe/`
export const HELMET = {
  name: 'Champro HXE',
  /** The photo's frame, in its own pixels */
  width: 1240,
  height: 1120,
  /**
   * Photo pixels per inch across the forehead. Champro publishes no shell sizes, so this comes from the photos: the
   * Large stands about 9 1/2 in tall from the crown to the bottom of the ear flaps, which spans 978 px here.
   */
  pxPerInch: 104,
  /** The middle of the forehead, above the brim, where the decal goes, in photo pixels */
  spot: { x: 620, y: 285 },
  /** The smooth part of the forehead, in inches. A bigger decal wraps over the crown or runs onto the brim. */
  panel: { w: 3.75, h: 2.5 },
}

/** The helmet photo's layers. The front has no logo, so every color uses the same ones. */
export function helmetStudio(_color: string): Studio {
  return {
    rect: { x: 0, y: 0, w: HELMET.width, h: HELMET.height },
    backdrop: `${DIR}studio.jpg`,
    shade: `${DIR}shade.webp`,
    light: `${DIR}light.webp`,
    trim: `${DIR}trim.webp`,
  }
}

/** Decal sizes to try on the helmet: the art's longest side, in inches */
export const DECAL_SIZES = [2, 2.5, 3, 3.5, 4]
export const DEFAULT_DECAL_INCHES = 3
export const decalInches = (n: number | undefined) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0.5 && n <= 12 ? n : DEFAULT_DECAL_INCHES

interface Box { x: number; y: number; w: number; h: number }

/**
 * Where the helmet photo goes around a decal, in the art's own pixels: the art's longest side shows `inches` long,
 * with its middle on the middle of the forehead. `art` is the box around the art.
 */
export function helmetBox(art: Box, inches: number): Box {
  // art pixels per photo pixel
  const k = Math.max(art.w, art.h, 1) / (decalInches(inches) * HELMET.pxPerInch)
  return {
    x: art.x + art.w / 2 - HELMET.spot.x * k, y: art.y + art.h / 2 - HELMET.spot.y * k,
    w: HELMET.width * k, h: HELMET.height * k,
  }
}

/** A decal's printed size at `inches` on its longest side, and whether it fits the smooth part of the forehead */
export function decalFit(art: { w: number; h: number }, inches: number): { w: number; h: number; fits: boolean } {
  const k = decalInches(inches) / Math.max(art.w, art.h, 1)
  const w = art.w * k, h = art.h * k
  return { w, h, fits: w <= HELMET.panel.w + 0.01 && h <= HELMET.panel.h + 0.01 }
}

/** The DPI that prints art `longSide` pixels long at `inches` */
export const decalDpi = (longSide: number, inches: number) => Math.max(1, Math.round(longSide / decalInches(inches)))
