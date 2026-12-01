import { describe, it, expect } from 'vitest'
import { fabricSymbols } from '../../../src/renderer/symbols/fabric.js'
import { renderSvg } from '../../../src/renderer/svg.js'
import { parse } from '../../../src/parser/parser.js'

describe('fabric symbols', () => {
  it('draws knit and purl differently and without chart grid lines', () => {
    const knit = fabricSymbols.knit({ kind: 'knit' }, 0, 0, 16)
    const purl = fabricSymbols.purl({ kind: 'purl' }, 0, 0, 16)
    expect(knit).not.toBe(purl)
    expect(knit + purl).not.toContain('#999')
  })

  it('leans decreases opposite ways', () => {
    expect(fabricSymbols.k2tog({ kind: 'k2tog' }, 0, 0, 16)).not.toBe(fabricSymbols.ssk({ kind: 'ssk' }, 0, 0, 16))
  })
})

describe("renderSvg 'fabric'", () => {
  it('renders a block with the fabric style', () => {
    const r = parse('CO 2\nRow 1 (RS): k1, p1\nRow 2 (WS): p1, k1')
    if (!r.ok) return expect.unreachable('parse failed')
    const svg = renderSvg(r.value, 'fabric')
    expect(svg).toMatch(/^<svg /)
    expect(svg).not.toContain('#999')
  })
})
