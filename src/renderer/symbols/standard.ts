import type { Stitch } from '../../domain/types.js'
import type { SymbolSet } from './types.js'

/** Background rect common to every cell. */
function bg(x: number, y: number, s: number): string {
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="white" stroke="#999" stroke-width="0.5"/>`
}

// A cable spans one cell per stitch it crosses. C#F holds stitches in front, so the strand
// on top runs from lower right to upper left; C#B is the mirror. The white underlay breaks
// the strand behind so direction reads in one colour.
export function cableCross(stitch: Stitch, x: number, y: number, size: number): string {
  const width = size * (stitch.kind === 'cable' ? stitch.count : 1)
  const pad = 3
  const top = y + pad
  const bottom = y + size - pad
  const strand = (from: number, to: number) => `M${from},${bottom} L${to},${top}`
  const leansLeft = strand(x + width - pad, x + pad)
  const leansRight = strand(x + pad, x + width - pad)
  const [under, over] = stitch.kind === 'cable' && stitch.direction === 'back'
    ? [leansLeft, leansRight]
    : [leansRight, leansLeft]
  return (
    `<rect x="${x}" y="${y}" width="${width}" height="${size}" fill="white" stroke="#999" stroke-width="0.5"/>` +
    `<path d="${under}" fill="none" stroke="#333" stroke-width="1.5"/>` +
    `<path d="${over}" fill="none" stroke="white" stroke-width="4"/>` +
    `<path d="${over}" fill="none" stroke="#333" stroke-width="1.5"/>`
  )
}

const line = (x1: number, y1: number, x2: number, y2: number) =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" stroke-width="1.5"/>`

// Double decreases draw two parallel slants; the twisted stitch is a crossed loop.
export const doubleDecreaseAndTwistSymbols = {
  k3tog: (_st: Stitch, x: number, y: number, s: number) =>
    bg(x, y, s) + line(x + 3, y + s - 3, x + s - 6, y + 3) + line(x + 6, y + s - 3, x + s - 3, y + 3),
  sssk: (_st: Stitch, x: number, y: number, s: number) =>
    bg(x, y, s) + line(x + 3, y + 3, x + s - 6, y + s - 3) + line(x + 6, y + 3, x + s - 3, y + s - 3),
  s2kp: (_st: Stitch, x: number, y: number, s: number) =>
    bg(x, y, s) + line(x + 3, y + s / 2, x + s / 2, y + 3) + line(x + s / 2, y + 3, x + s - 3, y + s / 2) + line(x + s / 2, y + 3, x + s / 2, y + s - 3),
  ktbl: (_st: Stitch, x: number, y: number, s: number) =>
    bg(x, y, s) +
    `<path d="M${x + s * 0.3},${y + s - 3} L${x + s * 0.7},${y + s * 0.45} A${s * 0.2},${s * 0.2} 0 1 0 ${x + s * 0.3},${y + s * 0.45} L${x + s * 0.7},${y + s - 3}" fill="none" stroke="#333" stroke-width="1.5"/>`,
  ptbl: (_st: Stitch, x: number, y: number, s: number) =>
    bg(x, y, s) +
    `<path d="M${x + s * 0.3},${y + s - 3} L${x + s * 0.7},${y + s * 0.45} A${s * 0.2},${s * 0.2} 0 1 0 ${x + s * 0.3},${y + s * 0.45} L${x + s * 0.7},${y + s - 3}" fill="none" stroke="#333" stroke-width="1.5"/>` +
    line(x + 3, y + s / 2, x + s - 3, y + s / 2),
}

export const standardSymbols: SymbolSet = {
  knit(stitch: Stitch, x: number, y: number, size: number): string {
    return bg(x, y, size)
  },

  purl(stitch: Stitch, x: number, y: number, size: number): string {
    const cx = x + size / 2
    const cy = y + size / 2
    return bg(x, y, size) + `<circle cx="${cx}" cy="${cy}" r="${size / 5}" fill="#333"/>`
  },

  'yarn-over'(stitch: Stitch, x: number, y: number, size: number): string {
    const cx = x + size / 2
    const cy = y + size / 2
    return bg(x, y, size) + `<circle cx="${cx}" cy="${cy}" r="${size / 4}" fill="none" stroke="#333" stroke-width="1"/>`
  },

  k2tog(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    return bg(x, y, size) +
      `<line x1="${x + pad}" y1="${y + size - pad}" x2="${x + size - pad}" y2="${y + pad}" stroke="#333" stroke-width="1.5"/>`
  },

  ssk(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    return bg(x, y, size) +
      `<line x1="${x + pad}" y1="${y + pad}" x2="${x + size - pad}" y2="${y + size - pad}" stroke="#333" stroke-width="1.5"/>`
  },

  kfb(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const mid = x + size / 2
    return (
      bg(x, y, size) +
      `<polyline points="${x + pad},${y + pad} ${mid},${y + size - pad} ${x + size - pad},${y + pad}" ` +
      `fill="none" stroke="#333" stroke-width="1.5"/>`
    )
  },

  slip(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cy = y + size / 2
    return bg(x, y, size) +
      `<line x1="${x + pad}" y1="${cy}" x2="${x + size - pad}" y2="${cy}" stroke="#333" stroke-width="1.5"/>`
  },

  cable: cableCross,

  m1l(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cy = y + size / 2
    return bg(x, y, size) +
      `<path d="M${x + size - pad},${y + pad} L${x + pad},${cy} L${x + size - pad},${y + size - pad}" fill="none" stroke="#333" stroke-width="1.5"/>`
  },

  m1r(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cy = y + size / 2
    return bg(x, y, size) +
      `<path d="M${x + pad},${y + pad} L${x + size - pad},${cy} L${x + pad},${y + size - pad}" fill="none" stroke="#333" stroke-width="1.5"/>`
  },

  p2tog(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cx = x + size / 2
    const cy = y + size / 2
    return bg(x, y, size) +
      `<circle cx="${cx}" cy="${cy}" r="2" fill="#333"/>` +
      `<line x1="${x + pad}" y1="${y + size - pad}" x2="${x + size - pad}" y2="${y + pad}" stroke="#333" stroke-width="1"/>`
  },

  ssp(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cx = x + size / 2
    const cy = y + size / 2
    return bg(x, y, size) +
      `<circle cx="${cx}" cy="${cy}" r="2" fill="#333"/>` +
      `<line x1="${x + pad}" y1="${y + pad}" x2="${x + size - pad}" y2="${y + size - pad}" stroke="#333" stroke-width="1"/>`
  },

  sk2p(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cx = x + size / 2
    const cy = y + size / 2
    return bg(x, y, size) +
      `<path d="M${x + pad},${y + pad} L${cx},${y + size - pad} L${x + size - pad},${y + pad}" fill="none" stroke="#333" stroke-width="1.5"/>` +
      `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${y + size - pad}" stroke="#333" stroke-width="1.5"/>`
  },

  'bind-off'(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    return bg(x, y, size) +
      `<line x1="${x + pad}" y1="${y + pad}" x2="${x + size - pad}" y2="${y + size - pad}" stroke="#333" stroke-width="1.5"/>` +
      `<line x1="${x + size - pad}" y1="${y + pad}" x2="${x + pad}" y2="${y + size - pad}" stroke="#333" stroke-width="1.5"/>`
  },

  'pick-up'(stitch: Stitch, x: number, y: number, size: number): string {
    const pad = 3
    const cx = x + size / 2
    return bg(x, y, size) +
      `<path d="M${x + pad},${y + size - pad} L${cx},${y + pad} L${x + size - pad},${y + size - pad}" fill="none" stroke="#333" stroke-width="1.5"/>`
  },

  bobble(stitch: Stitch, x: number, y: number, size: number): string {
    const cx = x + size / 2
    const cy = y + size / 2
    const outer = size * 0.42
    const inner = outer * 0.45
    const points = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 === 0 ? outer : inner
      const angle = -Math.PI / 2 + (i * Math.PI) / 5
      return `${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`
    }).join(' ')
    return bg(x, y, size) + `<polygon points="${points}" fill="#333"/>`
  },
  ...doubleDecreaseAndTwistSymbols,
}
