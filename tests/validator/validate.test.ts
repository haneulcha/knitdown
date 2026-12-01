import { describe, it, expect } from 'vitest'
import { validateStitch, validateRow, validateBlock } from '../../src/validator/validate.js'
import { parse } from '../../src/parser/parser.js'
import type { Stitch, Pattern } from '../../src/domain/types.js'

describe('validateStitch', () => {
  it('knit with enough stitches succeeds', () => {
    const stitch: Stitch = { kind: 'knit' }
    const result = validateStitch(stitch, { remaining: 10, output: 0, rowNumber: 1, worked: 0 })
    expect(result).toEqual({ ok: true, value: { remaining: 9, output: 1, rowNumber: 1, worked: 1 } })
  })

  it('k2tog with enough stitches succeeds (consumes 2, produces 1)', () => {
    const stitch: Stitch = { kind: 'k2tog' }
    const result = validateStitch(stitch, { remaining: 10, output: 0, rowNumber: 1, worked: 0 })
    expect(result).toEqual({ ok: true, value: { remaining: 8, output: 1, rowNumber: 1, worked: 1 } })
  })

  it('yarn-over always succeeds (consumes 0)', () => {
    const stitch: Stitch = { kind: 'yarn-over' }
    const result = validateStitch(stitch, { remaining: 0, output: 0, rowNumber: 1, worked: 0 })
    expect(result).toEqual({ ok: true, value: { remaining: 0, output: 1, rowNumber: 1, worked: 1 } })
  })

  it('k2tog with only 1 stitch fails', () => {
    const stitch: Stitch = { kind: 'k2tog' }
    const result = validateStitch(stitch, { remaining: 1, output: 0, rowNumber: 1, worked: 2 })
    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'insufficient-stitches',
        needed: 2,
        available: 1,
        location: { row: 1, position: 3 },
      },
    })
  })

  it('tracks consumed stitches across a row (k2tog, k2tog on 3 sts fails)', () => {
    const k2tog: Stitch = { kind: 'k2tog' }
    const first = validateStitch(k2tog, { remaining: 3, output: 0, rowNumber: 1, worked: 0 })
    if (!first.ok) return expect.unreachable('first k2tog should succeed')
    const second = validateStitch(k2tog, first.value)
    expect(second.ok).toBe(false)
  })

  it('cable with insufficient stitches fails', () => {
    const stitch: Stitch = { kind: 'cable', count: 6, direction: 'front' }
    const result = validateStitch(stitch, { remaining: 4, output: 0, rowNumber: 2, worked: 0 })
    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'insufficient-stitches',
        needed: 6,
        available: 4,
        location: { row: 2, position: 1 },
      },
    })
  })
})

describe('validateRow', () => {
  const s = (kind: Stitch['kind']): Pattern => ({
    kind: 'stitch',
    value: kind === 'cable'
      ? { kind: 'cable', count: 4, direction: 'front' as const }
      : { kind } as Stitch,
  })

  it('simple row k4 on 4 stitches → 4 stitches out', () => {
    const row: Pattern = {
      kind: 'row',
      stitches: [s('knit'), s('knit'), s('knit'), s('knit')],
      side: 'RS',
      rowNumber: 1,
    }
    const result = validateRow(row as Pattern & { kind: 'row' }, 4)
    expect(result).toEqual({ ok: true, value: 4 })
  })

  it('row with k2tog reduces count', () => {
    const row: Pattern = {
      kind: 'row',
      stitches: [s('knit'), s('k2tog'), s('knit')],
      side: 'RS',
      rowNumber: 1,
    }
    const result = validateRow(row as Pattern & { kind: 'row' }, 4)
    expect(result).toEqual({ ok: true, value: 3 })
  })

  it('row consuming more than available fails', () => {
    const row: Pattern = {
      kind: 'row',
      stitches: [s('k2tog'), s('k2tog')],
      side: 'RS',
      rowNumber: 1,
    }
    const result = validateRow(row as Pattern & { kind: 'row' }, 3)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.kind).toBe('insufficient-stitches')
    }
  })

  it('repeat node expands correctly', () => {
    const row: Pattern = {
      kind: 'row',
      stitches: [{
        kind: 'repeat',
        body: [s('knit'), s('purl')],
        times: 3,
      }],
      side: 'RS',
      rowNumber: 1,
    }
    const result = validateRow(row as Pattern & { kind: 'row' }, 6)
    expect(result).toEqual({ ok: true, value: 6 })
  })

  it('nested repeat works', () => {
    // *k1, *p1, yo* x2* x2 on 6 stitches
    // inner: p1, yo = consumes 1, produces 2, delta +1, repeated x2 = consumes 2, delta +2
    // outer body: k1 (delta 0) + inner (delta +2) = delta +2 per outer repeat
    // x2: start with 6, after first outer: k1(5) then p1(4)yo(5) p1(4)yo(5) = 5+2=7?
    // Let me trace: start=6
    // Outer iteration 1: k1 (consumes 1, count 6->6), *p1,yo*x2: p1(6->5+0=5..wait
    // Actually: k consumes 1 produces 1 delta 0. So count stays 6.
    // p1: consumes 1 produces 1 delta 0. count stays 6.
    // yo: consumes 0 produces 1 delta +1. count goes 6->7.
    // p1: count 7->7. yo: 7->8. So after inner x2: 8.
    // Outer iteration 2: k1: 8->8. p1: 8->8. yo: 8->9. p1: 9->9. yo: 9->10.
    // Final: 10.
    const row: Pattern = {
      kind: 'row',
      stitches: [{
        kind: 'repeat',
        body: [
          s('knit'),
          { kind: 'repeat', body: [s('purl'), s('yarn-over')], times: 2 },
        ],
        times: 2,
      }],
      side: 'RS',
      rowNumber: 1,
    }
    const result = validateRow(row as Pattern & { kind: 'row' }, 6)
    expect(result).toEqual({ ok: true, value: 10 })
  })
})

describe('validateRow leftover stitches', () => {
  it('fails when the row leaves stitches unworked on the left needle', () => {
    const row = { kind: 'row', stitches: [{ kind: 'repeat', body: [{ kind: 'stitch', value: { kind: 'knit' } }], times: 2 }], side: 'RS', rowNumber: 3 } as const
    expect(validateRow(row, 4)).toEqual({
      ok: false,
      error: { kind: 'count-mismatch', expected: 4, actual: 2, row: 3, afterBindOff: false },
    })
  })
})

describe('error position', () => {
  const firstError = (src: string) => {
    const r = parse(src)
    if (!r.ok || r.value.kind !== 'block') return expect.unreachable('parse failed')
    const v = validateBlock(r.value)
    if (v.ok) return expect.unreachable('expected an error')
    return v.error[0]
  }

  it('counts stitches from 1 across a counted run', () => {
    expect(firstError('CO 4\nRow 1 (RS): p5')).toMatchObject({ location: { row: 1, position: 5 } })
  })

  it('counts across repeat bodies, not within them', () => {
    expect(firstError('CO 4\nRow 1 (RS): k1, *p1, k1* x3')).toMatchObject({ location: { row: 1, position: 5 } })
  })
})

describe('validateBlock after a short row', () => {
  const validate = (src: string) => {
    const r = parse(src)
    if (!r.ok || r.value.kind !== 'block') return expect.unreachable('parse failed')
    return validateBlock(r.value)
  }

  it('carries the stitches actually on the needle into the next row', () => {
    expect(validate('CO 6\nRow 1 (RS): bo2\nRow 2 (WS): p4')).toEqual({
      ok: false,
      error: [{ kind: 'count-mismatch', expected: 6, actual: 2, row: 1, afterBindOff: false }],
    })
  })

  it('flags a one-stitch shortfall after a bind-off as the right-needle convention', () => {
    expect(validate('CO 6\nRow 1 (RS): bo2, k3')).toEqual({
      ok: false,
      error: [{ kind: 'count-mismatch', expected: 6, actual: 5, row: 1, afterBindOff: true }],
    })
  })

  it('accepts bind-off written with the right-needle stitch counted in the next instruction', () => {
    expect(validate('CO 6\nRow 1 (RS): bo2, k4\nRow 2 (WS): p4').ok).toBe(true)
  })

  it('counts increases made before the row stopped short', () => {
    expect(validate('CO 4\nRow 1 (RS): k1, yo, k1\nRow 2 (WS): p5')).toEqual({
      ok: false,
      error: [{ kind: 'count-mismatch', expected: 4, actual: 2, row: 1, afterBindOff: false }],
    })
  })
})

describe('validateBlock', () => {
  const s = (kind: Stitch['kind']): Pattern => ({
    kind: 'stitch',
    value: kind === 'cable'
      ? { kind: 'cable', count: 4, direction: 'front' as const }
      : { kind } as Stitch,
  })

  it('valid 2x2 rib block passes', () => {
    const block: Pattern = {
      kind: 'block',
      castOn: 8,
      rows: [
        {
          kind: 'row',
          stitches: [{ kind: 'repeat', body: [s('knit'), s('knit'), s('purl'), s('purl')], times: 2 }],
          side: 'RS',
          rowNumber: 1,
        },
        {
          kind: 'row',
          stitches: [{ kind: 'repeat', body: [s('purl'), s('purl'), s('knit'), s('knit')], times: 2 }],
          side: 'WS',
          rowNumber: 2,
        },
      ],
    }
    const result = validateBlock(block as Pattern & { kind: 'block' })
    expect(result).toEqual({ ok: true, value: undefined })
  })

  it('block with insufficient stitches fails', () => {
    const block: Pattern = {
      kind: 'block',
      castOn: 4,
      rows: [
        {
          kind: 'row',
          stitches: [s('knit'), s('knit'), s('knit'), s('knit'), s('knit')],
          side: 'RS',
          rowNumber: 1,
        },
      ],
    }
    const result = validateBlock(block as Pattern & { kind: 'block' })
    expect(result.ok).toBe(false)
  })

  it('shaping rows update count for next row', () => {
    const block: Pattern = {
      kind: 'block',
      castOn: 4,
      rows: [
        {
          kind: 'row',
          stitches: [s('knit'), s('kfb'), s('knit'), s('knit')],
          side: 'RS',
          rowNumber: 1,
        },
        {
          kind: 'row',
          stitches: [s('purl'), s('purl'), s('purl'), s('purl'), s('purl')],
          side: 'WS',
          rowNumber: 2,
        },
      ],
    }
    const result = validateBlock(block as Pattern & { kind: 'block' })
    expect(result).toEqual({ ok: true, value: undefined })
  })

  it('collects multiple errors', () => {
    const block: Pattern = {
      kind: 'block',
      castOn: 2,
      rows: [
        {
          kind: 'row',
          stitches: [s('k2tog'), s('k2tog')],
          side: 'RS',
          rowNumber: 1,
        },
      ],
    }
    const result = validateBlock(block as Pattern & { kind: 'block' })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.length).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('bobble', () => {
  it('bobble keeps the stitch count in a block', () => {
    const block: Pattern = {
      kind: 'block',
      castOn: 5,
      rows: [{
        kind: 'row',
        stitches: [
          { kind: 'repeat', body: [{ kind: 'stitch', value: { kind: 'knit' } }], times: 2 },
          { kind: 'stitch', value: { kind: 'bobble' } },
          { kind: 'repeat', body: [{ kind: 'stitch', value: { kind: 'knit' } }], times: 2 },
        ],
        side: 'RS',
        rowNumber: 1,
      }],
    }
    expect(validateBlock(block as Pattern & { kind: 'block' })).toEqual({ ok: true, value: undefined })
  })
})
