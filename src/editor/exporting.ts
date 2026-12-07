import { hexToRgba } from '../lib/color'
import { CAMO_TILE, camoTileUrl } from '../lib/camo'
import { decalDpi, decalInches, HELMET, helmetBox, helmetColorName, helmetStudio } from '../lib/helmet'
import { epicColorName, nearestEpicColor, shirtCamo, shirtColorName } from '../lib/palettes'
import { DEFAULT_DPI, ExportSettings, slug, TARGETS } from '../lib/printSpecs'
import { setPngDpi } from '../lib/png'
import {
  basicShirt, loadImage, loadSvg, PRINT_CENTER_X, printScale, printTop, SHIRT_H, SHIRT_W, studioFor,
  studioLightOpacity,
} from '../lib/shirt'
import type { Garment } from '../lib/shirt'
import { makeZip } from '../lib/zip'
import { artBounds, ctx2d, makeCanvas, readPixels } from './doc'
import { Check, decalChecks, designInks, inkColors, orderNote, screenChecks, shirtChecks } from './checks'
import { getDesigns } from './designs'
import { contentBounds, hideInks } from './pixels'
import { editor, PreviewSettings, resizeCanvas } from './store'

export interface ExportResult {
  canvas: HTMLCanvasElement
  /** The sized art without the background, for mockups */
  art: HTMLCanvasElement
  dpi: number | null
  png: Uint8Array
  checks: Check[]
  inks: { name?: string; hex: string }[]
  fileName: string
}

function trimmed(src: HTMLCanvasElement): HTMLCanvasElement {
  const box = contentBounds(readPixels(src))
  if (!box || (box.w === src.width && box.h === src.height)) return src
  const c = makeCanvas(box.w, box.h)
  ctx2d(c).drawImage(src, -box.x, -box.y)
  return c
}

function withBackground(src: HTMLCanvasElement, color: string | null): HTMLCanvasElement {
  if (!color) return src
  const c = makeCanvas(src.width, src.height)
  const g = ctx2d(c)
  g.fillStyle = color
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(src, 0, 0)
  return c
}

export async function encodePng(c: HTMLCanvasElement, dpi: number | null): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Export failed'))), 'image/png'))
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return dpi ? setPngDpi(bytes, dpi) : bytes
}

/** Sizes the art for the export target and draws it on the chosen background */
export async function buildExport(
  art: HTMLCanvasElement, s: ExportSettings, preview: PreviewSettings, docDpi: number, baseName: string,
): Promise<ExportResult> {
  let c = art
  let dpi: number | null
  const bg =
    s.background === 'transparent' ? null
      // in helmet decal mode the color behind the art is the helmet's
      : s.background === 'shirt' ? (preview.mode === 'decal' ? preview.helmetColor : preview.shirtColor)
        : s.background === 'board' ? (preview.boardColor === 'transparent' ? null : preview.boardColor)
          : s.customBackground

  if (s.target === 'custom') {
    if (s.trim) c = trimmed(c)
    if (s.sizeMode === 'width' && s.widthPx > 0 && s.widthPx !== c.width) {
      c = resizeCanvas(c, s.widthPx, Math.round((c.height * s.widthPx) / c.width), s.resample)
    }
    dpi = s.dpi || docDpi
  } else {
    const t = TARGETS[s.target]
    dpi = t.dpi
    c = trimmed(c)
    if (t.sizing.kind === 'inches') {
      // A decal keeps every pixel; the DPI says how big it prints
      dpi = decalDpi(Math.max(c.width, c.height), preview.decalInches)
    } else if (t.sizing.kind === 'keep') {
      if (docDpi !== DEFAULT_DPI && docDpi > 0) {
        // Keep the printed size: a 150 DPI design is resampled to 300
        const k = DEFAULT_DPI / docDpi
        c = resizeCanvas(c, Math.round(c.width * k), Math.round(c.height * k), s.resample)
      }
    } else if (t.sizing.kind === 'width') {
      const inner = t.sizing.width - t.sizing.pad * 2
      const h = Math.max(1, Math.round((c.height * inner) / c.width))
      const out = makeCanvas(t.sizing.width, h + t.sizing.pad * 2)
      const g = ctx2d(out)
      const scaled = resizeCanvas(c, inner, h, 'smooth')
      g.drawImage(scaled, t.sizing.pad, t.sizing.pad)
      c = out
    } else {
      const inner = t.sizing.size - t.sizing.pad * 2
      const k = Math.min(inner / c.width, inner / c.height)
      const w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k))
      const out = makeCanvas(t.sizing.size, t.sizing.size)
      ctx2d(out).drawImage(resizeCanvas(c, w, h, 'smooth'), Math.round((out.width - w) / 2), Math.round((out.height - h) / 2))
      c = out
    }
  }

  const px = readPixels(c)
  const inks = inkColors(px).map((k) => ({
    // Epic doesn't print decals, so a decal's other colors just go by their hex
    name: epicColorName(k.hex)
      ?? (s.target === 'decal' ? undefined : `Custom color (closest Epic color: ${nearestEpicColor(k.hex).swatch.name})`),
    hex: k.hex,
  }))
  const final = withBackground(c, bg)
  const png = await encodePng(final, dpi)
  let checks: Check[]
  if (s.target === 'shirt') {
    checks = shirtChecks(px, dpi ?? 0)
    if (bg) checks.push({ label: 'Background', status: 'warn', detail: 'A solid background is on. Epic wants transparent.' })
  } else if (s.target === 'logo') checks = screenChecks(px, png.length, 1024 * 1024)
  else if (s.target === 'icon') checks = screenChecks(px, png.length, 500 * 1024)
  else if (s.target === 'decal') checks = decalChecks(px, dpi ?? DEFAULT_DPI)
  else checks = []
  const suffix = s.target === 'custom' ? `${final.width}px`
    : s.target === 'decal' ? `decal-${String(decalInches(preview.decalInches)).replace('.', '-')}in`
      : TARGETS[s.target].suffix(final.width, final.height)
  return { canvas: final, art: c, dpi, png, checks: dedupe(checks), inks, fileName: `${slug(baseName)}-${suffix}.png` }
}

function dedupe(checks: Check[]): Check[] {
  // A background warning replaces the pass for the same check
  const out: Check[] = []
  for (const c of checks) {
    const i = out.findIndex((o) => o.label === c.label)
    if (i < 0) out.push(c)
    else if (c.status !== 'pass') out[i] = c
  }
  return out
}

/** The preview on the shirt background it had before helmet decal mode, for the Epic package's shirt mockup */
export const onShirt = (p: PreviewSettings): PreviewSettings => (p.mode === 'decal' ? { ...p, mode: p.shirtMode ?? 'shirt' } : p)

/**
 * The art on a shirt of the preview's color, its top on the print area's top. `sizeMode` sizes it as the preview's
 * setting does; left out, the art is at print size when the DPI is known.
 */
export async function renderMockup(
  art: HTMLCanvasElement, preview: PreviewSettings, dpi: number | null, sizeMode?: PreviewSettings['sizeMode'],
): Promise<HTMLCanvasElement> {
  if (preview.mode === 'decal') return renderDecalMockup(art, preview)
  const k = 1.6
  const garment = preview.garment ?? 'tee'
  // Realistic is the garment's studio photo; the others use its drawing
  const studio = preview.mode === 'realistic' ? studioFor(garment, preview.photo) : null
  // The picture's frame in shirt units: the studio photo, or the drawn shirt's box
  const f = studio ? studio.rect : { x: 0, y: 0, w: SHIRT_W, h: SHIRT_H }
  const c = makeCanvas(Math.round(f.w * k), Math.round(f.h * k))
  const g = ctx2d(c)
  g.imageSmoothingQuality = 'high'
  if (studio) {
    const [backdrop, shade, light] = await Promise.all([studio.backdrop, studio.shade, studio.light].map(loadImage))
    g.drawImage(backdrop, 0, 0, c.width, c.height)
    // the shirt: its color, cut to the shirt's outline
    const fabric = makeCanvas(c.width, c.height)
    const fg = ctx2d(fabric)
    const camo = shirtCamo(preview.shirtColor)
    fg.fillStyle = camo
      ? fg.createPattern(await loadImage(camoTileUrl(preview.shirtColor, camo, Math.round(CAMO_TILE * k))), 'repeat') ??
        preview.shirtColor
      : preview.shirtColor
    fg.fillRect(0, 0, c.width, c.height)
    fg.globalCompositeOperation = 'destination-in'
    fg.drawImage(shade, 0, 0, c.width, c.height)
    g.drawImage(fabric, 0, 0)
    drawArt(g, art, dpi, f, k, garment, sizeMode)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(shade, 0, 0, c.width, c.height)
    g.globalCompositeOperation = 'screen'
    g.globalAlpha = studioLightOpacity(preview.shirtColor)
    g.drawImage(light, 0, 0, c.width, c.height)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
  } else {
    g.fillStyle = preview.stageColor
    g.fillRect(0, 0, c.width, c.height)
    const drawing = basicShirt(preview.shirtColor, shirtCamo(preview.shirtColor), garment)
    g.drawImage(await loadSvg(drawing), 0, 0, c.width, c.height)
    drawArt(g, art, dpi, f, k, garment, sizeMode)
  }
  return c
}

/**
 * Helmet decal mode's picture, as the stage shows it: the art on the helmet photo, its longest side the picked size
 * and its middle on the side panel, or on the plain helmet color when the helmet isn't showing.
 */
async function renderDecalMockup(art: HTMLCanvasElement, preview: PreviewSettings): Promise<HTMLCanvasElement> {
  const color = preview.helmetColor
  if (!preview.helmet) {
    // The whole document with a little room around it, no bigger than it needs to be
    const side = Math.max(art.width, art.height) * 1.12
    const k = Math.min(1, 2400 / side)
    const c = makeCanvas(Math.round(side * k), Math.round(side * k))
    const g = ctx2d(c)
    g.imageSmoothingQuality = 'high'
    g.fillStyle = color
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(art, (c.width - art.width * k) / 2, (c.height - art.height * k) / 2, art.width * k, art.height * k)
    return c
  }
  const k = 1.6
  const studio = helmetStudio(color)
  const c = makeCanvas(Math.round(HELMET.width * k), Math.round(HELMET.height * k))
  const g = ctx2d(c)
  g.imageSmoothingQuality = 'high'
  const [backdrop, shade, light, trim] = await Promise.all(
    [studio.backdrop, studio.shade, studio.light, studio.trim!].map(loadImage),
  )
  g.drawImage(backdrop, 0, 0, c.width, c.height)
  // the helmet: its color, cut to its outline
  const shell = makeCanvas(c.width, c.height)
  const sg = ctx2d(shell)
  sg.fillStyle = color
  sg.fillRect(0, 0, c.width, c.height)
  sg.globalCompositeOperation = 'destination-in'
  sg.drawImage(shade, 0, 0, c.width, c.height)
  g.drawImage(shell, 0, 0)
  // the photo's box in the art's pixels says where the art goes in the photo's
  const box = helmetBox(artBounds(art) ?? { x: 0, y: 0, w: art.width, h: art.height }, preview.decalInches)
  const s = c.width / box.w
  g.drawImage(art, -box.x * s, -box.y * s, art.width * s, art.height * s)
  g.globalCompositeOperation = 'multiply'
  g.drawImage(shade, 0, 0, c.width, c.height)
  g.globalCompositeOperation = 'screen'
  g.globalAlpha = studioLightOpacity(color)
  g.drawImage(light, 0, 0, c.width, c.height)
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
  g.drawImage(trim, 0, 0, c.width, c.height)
  return c
}

/** Puts the art on the mockup's print area, at print size when the DPI is known */
function drawArt(
  g: CanvasRenderingContext2D, art: HTMLCanvasElement, dpi: number | null, f: { x: number; y: number }, k: number,
  garment: Garment, sizeMode?: PreviewSettings['sizeMode'],
) {
  const s = printScale(art.width, art.height, dpi ?? DEFAULT_DPI, sizeMode ?? (dpi ? 'actual' : 'fit')) * k
  const w = art.width * s, h = art.height * s
  g.drawImage(art, (PRINT_CENTER_X - f.x) * k - w / 2, (printTop(garment) - f.y) * k, w, h)
}

/** The whole document as the stage shows it: inks hidden on screen are left out, so the shirt shows through */
function shownArt(): HTMLCanvasElement {
  const src = editor.composite()
  const hidden = editor.state.hiddenInks
  if (!hidden.length) return src
  const px = readPixels(src)
  hideInks(px, hidden.map(hexToRgba), designInks(src).map((k) => k.rgba))
  const c = makeCanvas(src.width, src.height)
  ctx2d(c).putImageData(px, 0, 0)
  return c
}

/**
 * Downloads the shirt preview as it is on screen, as a PNG to share: the open color option placed and sized as the
 * stage has it, on the preview's shirt color. Named for the design, the option and the shirt color. In helmet decal
 * mode it's the decal on the helmet, or on the plain helmet color.
 */
export async function saveMockup(): Promise<void> {
  const { preview, name, dpi } = editor.state
  const d = getDesigns()
  const option = d.options.find((o) => o.id === d.optionId)?.name
  const decal = preview.mode === 'decal'
  const on = decal
    ? `${helmetColorName(preview.helmetColor) ?? ''} helmet`
    : shirtColorName(preview.shirtColor, preview.shirtCollection)?.name
  const m = await renderMockup(shownArt(), preview, dpi, preview.sizeMode)
  const parts = [d.designName || name, option, on].filter((p): p is string => !!p)
  await download(await encodePng(m, null), `${slug(...parts)}-${decal && !preview.helmet ? 'decal' : 'mockup'}.png`, 'image/png')
}

interface Downloads {
  save(r: { filename: string; data: Blob }): Promise<unknown>
}
type ClaudeHost = { use(name: 'downloads'): Promise<Downloads | null> }

/**
 * Saves a file. Inside a claude.ai artifact the page can't start downloads itself, so it asks the viewer through the
 * host's save prompt, which only takes some extensions; anywhere else it's an ordinary download link.
 */
export async function download(data: Blob | Uint8Array, name: string, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart], { type })
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  const saver = host ? await host.use('downloads').catch(() => null) : null
  if (saver) {
    const filename = /\.(png|zip|txt|json)$/i.test(name) ? name : `${name}.json`
    try {
      await saver.save({ filename, data: blob })
    } catch (e) {
      if ((e as { code?: string }).code !== 'declined') throw new Error("Couldn't save the file here")
    }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

/** The Epic package: print PNG, mockup, color list and the layered project, zipped */
export async function epicPackage(
  result: ExportResult, art: HTMLCanvasElement, preview: PreviewSettings, baseName: string,
  extras: { mockup: boolean; colors: boolean; project: Uint8Array | null },
): Promise<Blob> {
  const name = slug(baseName)
  const files: { name: string; data: Uint8Array }[] = [{ name: result.fileName, data: result.png }]
  if (extras.mockup) {
    // A shirt print's mockup is on a shirt, even when it's exported from helmet decal mode
    const m = await renderMockup(trimmedOrSame(art), onShirt(preview), result.dpi)
    files.push({ name: `${name}-mockup.png`, data: await encodePng(m, null) })
  }
  if (extras.colors) {
    files.push({
      name: `${name}-colors.txt`,
      data: new TextEncoder().encode(orderNote(result.canvas.width, result.canvas.height, result.inks)),
    })
  }
  if (extras.project) files.push({ name: `${name}.colorchute`, data: extras.project })
  return makeZip(files)
}

function trimmedOrSame(c: HTMLCanvasElement) {
  return trimmed(c)
}
