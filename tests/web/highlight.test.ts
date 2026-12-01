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
