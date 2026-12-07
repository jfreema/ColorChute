/**
 * Helmet decal mode: sticker art shown on a plain helmet color, or on a photo of the batting helmet it goes on.
 * Everything about the helmet lives here: its colors, its photo and where a decal sits on it.
 */
import { hexToRgba } from './color'
import type { Studio } from './shirt'

export interface HelmetSwatch {
  name: string
  hex: string
  /** Champro puts a black logo on this color instead of a white one */
  darkLogo?: boolean
}

/**
 * Champro HXE Matte (HXEM), the 17 solid colors on champrosports.com (Dec 2026). Each hex is fitted so the recolored
 * photo's side panel matches Champro's own photo of that color, so they are the colors as lit in a studio: Black is a
 * soft black and White a hair off white, like the helmets in the photos.
 */
export const HELMET_COLORS: HelmetSwatch[] = [
  { name: 'Black', hex: '#212228' },
  { name: 'Graphite', hex: '#585E68' },
  { name: 'White', hex: '#F2F3F7', darkLogo: true },
  { name: 'Navy', hex: '#1E273D' },
  { name: 'Royal', hex: '#0040A9' },
  { name: 'Light Blue', hex: '#70BAE0', darkLogo: true },
  { name: 'Teal', hex: '#006C94' },
  { name: 'Purple', hex: '#191D68' },
  { name: 'Maroon', hex: '#632334' },
  { name: 'Cardinal', hex: '#C3404A' },
  { name: 'Scarlet', hex: '#F4192C' },
  { name: 'Orange', hex: '#EA5117' },
  { name: 'Knoxville Orange', hex: '#FE9F17' },
  { name: 'Gold', hex: '#FED12B', darkLogo: true },
  { name: 'Vegas Gold', hex: '#FDD793', darkLogo: true },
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
 * The helmet photo: Champro's side view of the HXE Matte in Graphite, a size Large (hat 6 7/8 to 7 1/2), with a
 * margin added around it. A mid gray shows both the shadows and the sheen, so that one photo gives every layer, all in
 * the same frame (public/helmet/hxe, built by helmet-mockup-build.py in the project's files):
 * - studio.jpg, a made-up gray studio sweep with the helmet's shadow and no helmet
 * - shade.webp, the shell's shading as gray (multiply), with the helmet's outline in its alpha
 * - light.webp, the matte sheen (screen), which makes a dark helmet look lit instead of flat
 * - trim.webp, what doesn't take the helmet color: the padding seen through the ear hole and vents, the screws and
 *   the logo, drawn on top. trim-dark.webp is the same with the logo in black, for the light helmets.
 * The helmet itself is the chosen color, cut out with shade.webp's alpha. Recolored this way it matches Champro's
 * photos of all 17 colors.
 */
const DIR = `${import.meta.env.BASE_URL}helmet/hxe/`
export const HELMET = {
  name: 'Champro HXE',
  /** The photo's frame, in its own pixels */
  width: 1240,
  height: 1080,
  /**
   * Photo pixels per inch on the side panel. Champro publishes no shell sizes, so this comes from the photo: the
   * Large is about 12 1/4 in from the bill to the back, which spans 979 px turned a little away from the camera.
   */
  pxPerInch: 84,
  /** The middle of the clean part of the side panel, where a side decal goes, in photo pixels */
  spot: { x: 485, y: 425 },
  /** The clean part of the side panel, in inches. A bigger decal runs onto the vents or the panel's edges. */
  panel: { w: 3.3, h: 2.8 },
}

/** The helmet photo's layers for a helmet color */
export function helmetStudio(color: string): Studio {
  const swatch = HELMET_COLORS.find((c) => c.hex === color.toUpperCase())
  // A color that isn't one of Champro's gets the logo that shows up on it
  const [r, g, b] = hexToRgba(color)
  const darkLogo = swatch ? !!swatch.darkLogo : (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72
  return {
    rect: { x: 0, y: 0, w: HELMET.width, h: HELMET.height },
    backdrop: `${DIR}studio.jpg`,
    shade: `${DIR}shade.webp`,
    light: `${DIR}light.webp`,
    trim: `${DIR}${darkLogo ? 'trim-dark' : 'trim'}.webp`,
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
 * with its middle on the middle of the side panel. `art` is the box around the art.
 */
export function helmetBox(art: Box, inches: number): Box {
  // art pixels per photo pixel
  const k = Math.max(art.w, art.h, 1) / (decalInches(inches) * HELMET.pxPerInch)
  return {
    x: art.x + art.w / 2 - HELMET.spot.x * k, y: art.y + art.h / 2 - HELMET.spot.y * k,
    w: HELMET.width * k, h: HELMET.height * k,
  }
}

/** A decal's printed size at `inches` on its longest side, and whether it fits the clean part of the side panel */
export function decalFit(art: { w: number; h: number }, inches: number): { w: number; h: number; fits: boolean } {
  const k = decalInches(inches) / Math.max(art.w, art.h, 1)
  const w = art.w * k, h = art.h * k
  return { w, h, fits: w <= HELMET.panel.w + 0.01 && h <= HELMET.panel.h + 0.01 }
}

/** The DPI that prints art `longSide` pixels long at `inches` */
export const decalDpi = (longSide: number, inches: number) => Math.max(1, Math.round(longSide / decalInches(inches)))
