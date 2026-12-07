import { describe, expect, it } from 'vitest'
import { buildLink, parseLink } from '../editor/links'
import type { PreviewSettings } from '../editor/store'

const preview: PreviewSettings = {
  mode: 'realistic', boardColor: '#FFFFFF', shirtColor: '#0A2041', stageColor: '#DCE6FF', sizeMode: 'actual',
  helmetColor: '#212228', decalInches: 3,
}

describe('design links', () => {
  it('round-trips the option, background and view', () => {
    const href = buildLink('https://cc.example', 's', 'Ab_c-123', {
      option: 'Lmhz1', preview, frame: { x: -120.4, y: 30.6, w: 1600, h: 900.2 },
    })
    expect(href).toBe('https://cc.example/s/Ab_c-123?option=Lmhz1&bg=realistic&shirt=0a2041&behind=dce6ff&view=-120,31,1600,900')
    const link = parseLink(href)!
    expect(link.kind).toBe('s')
    expect(link.id).toBe('Ab_c-123')
    expect(link.option).toBe('Lmhz1')
    expect(link.preview).toEqual({
      mode: 'realistic', sizeMode: 'actual', shirtColor: '#0A2041', garment: 'tee', stageColor: '#DCE6FF',
    })
    expect(link.frame).toEqual({ x: -120, y: 31, w: 1600, h: 900 })
  })

  it('sends the square color, or clear for a checkerboard, and only fill-chest print size', () => {
    const sq = parseLink(buildLink('https://x.y', 'p', 'pub1', { preview: { ...preview, mode: 'square', boardColor: 'transparent' } }))!
    expect(sq.kind).toBe('p')
    expect(sq.preview).toEqual({ mode: 'square', boardColor: 'transparent', stageColor: '#DCE6FF' })
    expect(sq.frame).toBeUndefined()
    const fill = parseLink(buildLink('https://x.y', 'p', 'pub1', { preview: { ...preview, mode: 'shirt', sizeMode: 'fit' } }))!
    expect(fill.preview.sizeMode).toBe('fit')
  })

  it('sends a hoodie or crewneck, and reads a shirt link without one as a t-shirt', () => {
    const href = buildLink('https://x.y', 's', 'tok', { preview: { ...preview, mode: 'shirt', garment: 'hoodie' } })
    expect(href).toBe('https://x.y/s/tok?bg=shirt&shirt=0a2041&garment=hoodie&behind=dce6ff')
    expect(parseLink(href)!.preview.garment).toBe('hoodie')
    expect(parseLink('https://x.y/s/tok?bg=shirt&shirt=0a2041')!.preview.garment).toBe('tee')
    expect(parseLink('https://x.y/s/tok?bg=shirt&garment=cape')!.preview.garment).toBe('tee')
    expect(parseLink('https://x.y/s/tok?bg=square&garment=crew')!.preview.garment).toBeUndefined()
  })

  it("sends a blank's own photo, and clears it for a shirt link without one", () => {
    const href = buildLink('https://x.y', 's', 'tok', { preview: { ...preview, garment: 'tee', photo: 'tt11' } })
    expect(href).toBe('https://x.y/s/tok?bg=realistic&shirt=0a2041&photo=tt11&behind=dce6ff')
    expect(parseLink(href)!.preview.photo).toBe('tt11')
    const plain = parseLink('https://x.y/s/tok?bg=realistic&shirt=0a2041')!.preview
    // present but empty, so applying the link clears the photo someone had open
    expect('photo' in plain).toBe(true)
    expect(plain.photo).toBeUndefined()
    expect(parseLink('https://x.y/s/tok?bg=realistic&photo=nope')!.preview.photo).toBeUndefined()
    expect(buildLink('https://x.y', 's', 'tok', { preview: { ...preview, mode: 'square', photo: 'tt11' } })).not.toContain('photo')
  })

  it('sends a helmet decal with its helmet color, and the helmet photo and decal size only when the helmet shows', () => {
    const decal: PreviewSettings = { ...preview, mode: 'decal', helmetColor: '#0040A9', decalInches: 3.5 }
    const plain = buildLink('https://x.y', 's', 'tok', { preview: decal })
    // The helmet color is the whole background, so nothing is behind it and no shirt settings go along
    expect(plain).toBe('https://x.y/s/tok?bg=decal&helmet=0040a9')
    expect(parseLink(plain)!.preview).toEqual({ mode: 'decal', helmetColor: '#0040A9', helmet: false })

    const worn = buildLink('https://x.y', 's', 'tok', { preview: { ...decal, helmet: true } })
    expect(worn).toBe('https://x.y/s/tok?bg=decal&helmet=0040a9&mockup=1&size=3.5&behind=dce6ff')
    expect(parseLink(worn)!.preview).toEqual({
      mode: 'decal', helmetColor: '#0040A9', helmet: true, decalInches: 3.5, stageColor: '#DCE6FF',
    })
    // A size that makes no sense falls back to the usual one
    expect(parseLink('https://x.y/s/tok?bg=decal&mockup=1&size=900')!.preview.decalInches).toBe(3)
  })

  it('keeps helmet settings out of shirt links, and shirt settings out of helmet decal links', () => {
    const shirt = buildLink('https://x.y', 's', 'tok', { preview: { ...preview, helmet: true, helmetColor: '#0040A9' } })
    expect(shirt).toBe('https://x.y/s/tok?bg=realistic&shirt=0a2041&behind=dce6ff')
    const onShirt = parseLink('https://x.y/s/tok?bg=shirt&shirt=0a2041&helmet=0040a9&mockup=1&size=4')!.preview
    expect(onShirt.helmetColor).toBeUndefined()
    expect(onShirt.helmet).toBeUndefined()
    expect(onShirt.decalInches).toBeUndefined()
    const onDecal = parseLink('https://x.y/s/tok?bg=decal&helmet=0040a9&garment=hoodie&photo=tt11&print=fill')!.preview
    expect(onDecal.garment).toBeUndefined()
    expect('photo' in onDecal).toBe(false)
    expect(onDecal.sizeMode).toBeUndefined()
  })

  it('ignores addresses that are not links and settings that are bad', () => {
    expect(parseLink('https://x.y/')).toBeNull()
    expect(parseLink('https://x.y/s/')).toBeNull()
    expect(parseLink('https://x.y/s/a/b')).toBeNull()
    expect(parseLink('https://x.y/s/bad%20id')).toBeNull()
    const link = parseLink('https://x.y/s/tok?bg=moon&shirt=red&behind=12345&view=1,2,0,4&option=../x')!
    expect(link).toEqual({ kind: 's', id: 'tok', preview: {} })
  })
})
