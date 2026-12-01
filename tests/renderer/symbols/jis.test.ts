import { describe, it, expect } from 'vitest'
import { jisSymbols } from '../../../src/renderer/symbols/jis.js'
import type { Stitch } from '../../../src/domain/types.js'

describe('jisSymbols', () => {
  const x = 0
  const y = 0
  const size = 16

  it('renders knit as vertical line (not empty rect)', () => {
    const stitch: Stitch = { kind: 'knit' }
    const svg = jisSymbols.knit(stitch, x, y, size)
    expect(svg).toContain('<rect')
    expect(svg).toContain('<line')
  })

  it('renders purl as horizontal line', () => {
    const stitch: Stitch = { kind: 'purl' }
    const svg = jisSymbols.purl(stitch, x, y, size)
    expect(svg).toContain('<line')
  })

  it('renders yarn-over as open circle (same as standard)', () => {
    const stitch: Stitch = { kind: 'yarn-over' }
    const svg = jisSymbols['yarn-over'](stitch, x, y, size)
    expect(svg).toContain('<circle')
    expect(svg).toContain('fill="none"')
  })

  it('renders p2tog with dot (distinguishes from k2tog)', () => {
    const k2togSvg = jisSymbols.k2tog({ kind: 'k2tog' }, x, y, size)
    const p2togSvg = jisSymbols.p2tog({ kind: 'p2tog' }, x, y, size)
    expect(p2togSvg).toContain('<circle')
    expect(k2togSvg).not.toContain('<circle')
  })

  it('has a renderer for every StitchKind', () => {
    const kinds = [
      'knit', 'purl', 'yarn-over', 'k2tog', 'ssk', 'kfb', 'slip', 'cable',
      'm1l', 'm1r', 'p2tog', 'ssp', 'sk2p', 'bind-off', 'pick-up', 'bobble',
    ] as const
    for (const kind of kinds) {
      expect(typeof jisSymbols[kind]).toBe('function')
    }
  })
})

describe('jisSymbols bobble', () => {
  it('renders bobble as a ring with an inner dot, distinct from yarn-over', () => {
    const svg = jisSymbols.bobble({ kind: 'bobble' }, 0, 0, 16)
    expect((svg.match(/<circle/g) ?? []).length).toBe(2)
    expect(svg).not.toBe(jisSymbols['yarn-over']({ kind: 'yarn-over' }, 0, 0, 16))
  })
})

describe('jisSymbols cable', () => {
  const front: Stitch = { kind: 'cable', count: 4, direction: 'front' }
  const back: Stitch = { kind: 'cable', count: 4, direction: 'back' }
  const lastPathStart = (svg: string) => svg.match(/<path d="M([\d.]+),/g)?.at(-1)

  it('spans one cell per crossed stitch', () => {
    expect(jisSymbols.cable(front, 0, 0, 16)).toContain('width="64"')
  })

  it('draws the held-in-front strand on top: C#F leans left (from lower right), C#B leans right', () => {
    expect(lastPathStart(jisSymbols.cable(front, 0, 0, 16))).toBe('<path d="M61,')
    expect(lastPathStart(jisSymbols.cable(back, 0, 0, 16))).toBe('<path d="M3,')
  })
})
