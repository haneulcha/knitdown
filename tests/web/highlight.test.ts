import { describe, it, expect } from 'vitest'
import { highlightSegments, highlightHtml } from '../../web/highlight.js'

const classed = (src: string) =>
  highlightSegments(src).filter((s) => s.cls !== null).map((s) => [s.cls, s.text])

describe('highlightSegments', () => {
  it('classes tokens from the real lexer and comments in between', () => {
    expect(classed('CO 4\nRow 1 (RS): k2, *p1, MB* x2, C4F // note')).toEqual([
      ['cast-on', 'CO 4'],
      ['row', 'Row 1 (RS)'],
      ['stitch', 'k2'],
      ['repeat', '*'],
      ['stitch', 'p1'],
      ['stitch', 'MB'],
      ['repeat', '*'],
      ['repeat', 'x2'],
      ['cable', 'C4F'],
      ['comment', '// note'],
    ])
  })

  it('highlights round headers like row headers', () => {
    expect(classed('Rnd 1: k2')[0]).toEqual(['row', 'Rnd 1'])
    expect(highlightHtml('CO 2\nRnd 1: k1', new Set([1])).split('\n')[1]).toMatch(/^<span class="hl-error">/)
  })

  it('marks the metadata header as one block', () => {
    expect(classed('---\nname: a\ncast-on: 2\n---\nRow 1 (RS): k2')[0]).toEqual(['meta', '---\nname: a\ncast-on: 2\n---\n'])
  })

  it('still highlights what lexes before an unknown character', () => {
    expect(classed('Row 1 (RS): k2, zz')).toEqual([['row', 'Row 1 (RS)'], ['stitch', 'k2']])
  })

  it('covers the whole source text', () => {
    const src = '---\ncast-on: 2\n---\n// c\nRow 1 (RS): k2, zz\n'
    expect(highlightSegments(src).map((s) => s.text).join('')).toBe(src)
  })
})

describe('highlightHtml', () => {
  it('escapes source text', () => {
    expect(highlightHtml('// <b>&')).toContain('&lt;b&gt;&amp;')
  })
})

describe('highlightHtml error lines', () => {
  const lines = (html: string) => html.split('\n')

  it('marks the source line of each failing row number', () => {
    const html = highlightHtml('CO 2\nRow 1 (RS): k1\nRow 2 (WS): p2', new Set([1]))
    expect(lines(html)[1]).toMatch(/^<span class="hl-error">/)
    expect(lines(html)[2]).not.toContain('hl-error')
  })

  it('finds rows below a metadata header', () => {
    const html = highlightHtml('---\ncast-on: 2\n---\nRow 1 (RS): k2\nRow 2 (WS): p1', new Set([2]))
    expect(lines(html)[4]).toMatch(/^<span class="hl-error">/)
  })

  it('marks a range header when any row inside it fails', () => {
    expect(highlightHtml('CO 4\nRnds 1-5: k4', new Set([3])).split('\n')[1]).toMatch(/^<span class="hl-error">/)
  })

  it('marks the line of a character the lexer rejects', () => {
    const html = highlightHtml('CO 2\nRow 1 (RS): k2\nRow 2 (WS): zz')
    expect(lines(html)[2]).toMatch(/^<span class="hl-error">/)
    expect(lines(html)[1]).not.toContain('hl-error')
  })
})
