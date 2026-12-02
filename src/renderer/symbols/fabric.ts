import type { Stitch } from '../../domain/types.js'
import type { SymbolSet } from './types.js'

const YARN = '#e9d8b8'
const SHADE = '#b8966a'
const LIGHT = '#f7ecd8'
const HOLE = '#4e3b2a'

function base(x: number, y: number, w: number, h: number): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${YARN}"/>`
}

function stroke(x1: number, y1: number, x2: number, y2: number, s: number, color = SHADE, weight = 0.16): string {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${s * weight}" stroke-linecap="round"/>`
}

// A knit stitch seen from the front is a V: two legs meeting at the bottom.
function vee(x: number, y: number, s: number): string {
  const p = s * 0.2
  return stroke(x + p, y + p, x + s / 2, y + s - p, s) + stroke(x + s - p, y + p, x + s / 2, y + s - p, s)
}

// A purl stitch shows a horizontal bump.
function bump(x: number, y: number, s: number): string {
  return `<ellipse cx="${x + s / 2}" cy="${y + s / 2}" rx="${s * 0.36}" ry="${s * 0.17}" fill="${SHADE}"/>`
}

// Decreases: the stitch on top leans right (k2tog family) or left (ssk family).
function lean(x: number, y: number, s: number, toward: 'right' | 'left'): string {
  const p = s * 0.18
  return toward === 'right'
    ? stroke(x + p, y + s - p, x + s - p, y + p, s, SHADE, 0.24)
    : stroke(x + s - p, y + s - p, x + p, y + p, s, SHADE, 0.24)
}

function cableBands(stitch: Stitch, x: number, y: number, s: number): string {
  const w = s * (stitch.kind === 'cable' ? stitch.count : 1)
  const p = s * 0.25
  const leansLeft: [number, number, number, number] = [x + w - p, y + s - p, x + p, y + p]
  const leansRight: [number, number, number, number] = [x + p, y + s - p, x + w - p, y + p]
  const [under, over] = stitch.kind === 'cable' && stitch.direction === 'back' ? [leansLeft, leansRight] : [leansRight, leansLeft]
  return (
    base(x, y, w, s) +
    stroke(...under, s, SHADE, 0.45) +
    stroke(...over, s, SHADE, 0.55) +
    stroke(...over, s, LIGHT, 0.35)
  )
}

export const fabricSymbols: SymbolSet = {
  knit: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s),
  purl: (_st, x, y, s) => base(x, y, s, s) + bump(x, y, s),
  'yarn-over': (_st, x, y, s) => base(x, y, s, s) + `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.2}" fill="${HOLE}"/>`,
  k2tog: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + lean(x, y, s, 'right'),
  ssk: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + lean(x, y, s, 'left'),
  kfb: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + stroke(x + s * 0.3, y + s * 0.18, x + s * 0.7, y + s * 0.18, s),
  slip: (_st, x, y, s) => base(x, y, s, s) + stroke(x + s / 2, y + s * 0.15, x + s / 2, y + s * 0.85, s, SHADE, 0.22),
  cable: cableBands,
  m1l: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + stroke(x + s * 0.2, y + s * 0.8, x + s * 0.45, y + s * 0.55, s, SHADE, 0.1),
  m1r: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + stroke(x + s * 0.8, y + s * 0.8, x + s * 0.55, y + s * 0.55, s, SHADE, 0.1),
  p2tog: (_st, x, y, s) => base(x, y, s, s) + bump(x, y, s) + lean(x, y, s, 'right'),
  ssp: (_st, x, y, s) => base(x, y, s, s) + bump(x, y, s) + lean(x, y, s, 'left'),
  sk2p: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + stroke(x + s / 2, y + s * 0.15, x + s / 2, y + s * 0.85, s, SHADE, 0.24),
  'bind-off': (_st, x, y, s) =>
    base(x, y, s, s) + `<ellipse cx="${x + s / 2}" cy="${y + s * 0.35}" rx="${s * 0.4}" ry="${s * 0.14}" fill="none" stroke="${SHADE}" stroke-width="${s * 0.1}"/>`,
  'pick-up': (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s),
  k3tog: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + lean(x, y, s, 'right') + stroke(x + s * 0.35, y + s * 0.82, x + s * 0.82, y + s * 0.35, s, SHADE, 0.14),
  sssk: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + lean(x, y, s, 'left') + stroke(x + s * 0.65, y + s * 0.82, x + s * 0.18, y + s * 0.35, s, SHADE, 0.14),
  s2kp: (_st, x, y, s) => base(x, y, s, s) + vee(x, y, s) + stroke(x + s / 2, y + s * 0.1, x + s / 2, y + s * 0.9, s, LIGHT, 0.24),
  ktbl: (_st, x, y, s) => base(x, y, s, s) + stroke(x + s * 0.25, y + s * 0.2, x + s * 0.6, y + s * 0.8, s) + stroke(x + s * 0.75, y + s * 0.2, x + s * 0.4, y + s * 0.8, s),
  ptbl: (_st, x, y, s) => base(x, y, s, s) + bump(x, y, s) + stroke(x + s * 0.35, y + s * 0.35, x + s * 0.65, y + s * 0.65, s, LIGHT, 0.1),
  bobble: (_st, x, y, s) =>
    base(x, y, s, s) +
    `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s * 0.38}" fill="${SHADE}"/>` +
    `<circle cx="${x + s * 0.42}" cy="${y + s * 0.42}" r="${s * 0.12}" fill="${LIGHT}"/>`,
}
