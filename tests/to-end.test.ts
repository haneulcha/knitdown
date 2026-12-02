import { describe, it, expect } from 'vitest'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}
const timesOf = (b: Pattern & { kind: 'block' }) =>
  b.rows.map((r) => (r.kind === 'row' ? r.stitches.filter((s) => s.kind === 'repeat').map((s) => (s.kind === 'repeat' ? s.times : 0)) : []))

describe('to end', () => {
  it('fills a single stitch to the end of the row', () => {
    expect(timesOf(block('CO 8\nRow 1 (RS): k to end'))).toEqual([[8]])
  })

  it('repeats a group to the end around fixed stitches', () => {
    expect(timesOf(block('CO 10\nRow 1 (RS): k1, *k2, p2* to end, k1'))).toEqual([[2]])
  })

  it('resolves each row from the stitches actually on the needle', () => {
    const b = block('CO 16\nRnds 1-2: *k2tog* to end\nRnd 3: k to end')
    expect(timesOf(b)).toEqual([[8], [4], [4]])
    expect(validateBlock(b).ok).toBe(true)
  })

  it('respects stitches left behind by a short row', () => {
    expect(timesOf(block('CO 10\nRow 1 (RS): k6, w&t\nRow 2 (WS): p to end'))).toEqual([[6], [6]])
  })

  it('reports a repeat that does not fit the remaining stitches', () => {
    const r = parse('CO 10\nRow 1 (RS): *k2, p2* to end')
    expect(!r.ok && r.error.message).toMatch(/row 1.*4.*10/i)
  })

  it('rejects two to-end items in a row and one inside a repeat', () => {
    expect(parse('CO 8\nRow 1 (RS): k to end, p to end').ok).toBe(false)
    expect(parse('CO 8\nRow 1 (RS): *k to end* x2').ok).toBe(false)
  })
})

describe('to-end errors point at their row', () => {
  it('carries the row number so editors can mark the line', () => {
    const r = parse('CO 10\nRow 1 (RS): k10\nRow 2 (WS): *k2, p2* to end')
    expect(!r.ok && r.error.row).toBe(2)
  })
})
