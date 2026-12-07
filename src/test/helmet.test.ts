import { describe, expect, it } from 'vitest'
import {
  decalDpi, decalFit, decalInches, DEFAULT_HELMET_COLOR, HELMET, HELMET_COLORS, helmetBox, helmetColorName, helmetStudio,
} from '../lib/helmet'

describe('helmet decal', () => {
  it('places the helmet photo so the decal is the asked size, centered on the side panel', () => {
    // 1200 px of art shown 3 in long: 400 art px per inch against the photo's 84
    const art = { x: 100, y: 50, w: 1200, h: 600 }
    const box = helmetBox(art, 3)
    const k = box.w / HELMET.width
    expect(k).toBeCloseTo(1200 / (3 * HELMET.pxPerInch))
    expect(box.h / HELMET.height).toBeCloseTo(k)
    // the middle of the art is on the panel's spot
    expect(box.x + HELMET.spot.x * k).toBeCloseTo(art.x + art.w / 2)
    expect(box.y + HELMET.spot.y * k).toBeCloseTo(art.y + art.h / 2)
    // a bigger decal means a smaller helmet around the same art
    expect(helmetBox(art, 4).w).toBeLessThan(box.w)
    // tall art is measured by its height
    expect(helmetBox({ x: 0, y: 0, w: 300, h: 1200 }, 3).w).toBeCloseTo(box.w)
  })

  it('doesn’t depend on where the art sits or how much empty canvas is around it', () => {
    const a = helmetBox({ x: 0, y: 0, w: 900, h: 900 }, 3)
    const b = helmetBox({ x: 1200, y: 700, w: 900, h: 900 }, 3)
    expect(b.w).toBeCloseTo(a.w)
    expect(b.x - a.x).toBeCloseTo(1200)
    expect(b.y - a.y).toBeCloseTo(700)
  })

  it('says the printed size and whether it fits the clean part of the side panel', () => {
    expect(decalFit({ w: 1200, h: 600 }, 3)).toEqual({ w: 3, h: 1.5, fits: true })
    expect(decalFit({ w: 600, h: 1200 }, 2.5).fits).toBe(true)
    // 3 in tall is taller than the panel
    expect(decalFit({ w: 600, h: 1200 }, 3).fits).toBe(false)
    expect(decalFit({ w: 1200, h: 600 }, 4).fits).toBe(false)
  })

  it('works out the DPI a decal prints at, and falls back on a size that makes no sense', () => {
    expect(decalDpi(1200, 3)).toBe(400)
    expect(decalDpi(900, 4)).toBe(225)
    expect(decalInches(NaN)).toBe(3)
    expect(decalInches(0)).toBe(3)
    expect(decalInches(40)).toBe(3)
    expect(decalInches(2.5)).toBe(2.5)
  })

  it('names Champro’s colors and gives light helmets the black logo', () => {
    expect(HELMET_COLORS).toHaveLength(17)
    expect(new Set(HELMET_COLORS.map((c) => c.hex)).size).toBe(17)
    expect(helmetColorName(DEFAULT_HELMET_COLOR)).toBe('Black')
    expect(helmetColorName('#0040a9')).toBe('Royal')
    expect(helmetColorName('#123456')).toBeUndefined()
    expect(helmetStudio('#212228').trim).toMatch(/trim\.webp$/)
    expect(helmetStudio('#F2F3F7').trim).toMatch(/trim-dark\.webp$/)
    // colors that aren't Champro's get the logo that shows up on them
    expect(helmetStudio('#FFFF99').trim).toMatch(/trim-dark\.webp$/)
    expect(helmetStudio('#330000').trim).toMatch(/trim\.webp$/)
  })
})
