import { contentBounds, Rect } from './pixels'

export interface Layer {
  id: string
  name: string
  visible: boolean
  /** 0–1 */
  opacity: number
  canvas: HTMLCanvasElement
}

let next = 1
export const newId = () => `L${Date.now().toString(36)}${(next++).toString(36)}`

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  return c.getContext('2d', { willReadFrequently: true })!
}

export function makeLayer(name: string, w: number, h: number): Layer {
  return { id: newId(), name, visible: true, opacity: 1, canvas: makeCanvas(w, h) }
}

export function readPixels(c: HTMLCanvasElement): ImageData {
  return ctx2d(c).getImageData(0, 0, c.width, c.height)
}

/**
 * The box around everything drawn on a canvas, or null when it's empty. Found on a small copy, since reading every
 * pixel of a full-size canvas is slow, so it can be off by a few pixels on a big one.
 */
export function artBounds(src: HTMLCanvasElement): Rect | null {
  const k = Math.min(1, 600 / Math.max(src.width, src.height, 1))
  const probe = makeCanvas(Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k)))
  ctx2d(probe).drawImage(src, 0, 0, probe.width, probe.height)
  const box = contentBounds(readPixels(probe))
  probe.width = 0
  if (!box) return null
  const x = Math.max(0, Math.floor(box.x / k)), y = Math.max(0, Math.floor(box.y / k))
  return {
    x, y,
    w: Math.min(src.width, Math.ceil((box.x + box.w) / k)) - x, h: Math.min(src.height, Math.ceil((box.y + box.h) / k)) - y,
  }
}
