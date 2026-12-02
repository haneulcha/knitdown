import { describe, it, expect } from 'vitest'
import { tokenize } from '../src/parser/lexer.js'
import { parse } from '../src/parser/parser.js'
import { parseMetadata } from '../src/parser/metadata.js'
import { layoutChart } from '../src/renderer/layout.js'
import { renderSvg } from '../src/renderer/svg.js'
import { renderText } from '../src/renderer/text.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}

describe('colorwork', () => {
  it('lexes a colour letter after a stitch', () => {
    const r = tokenize('k2@B')
    expect(r.ok && r.value).toEqual([{ kind: 'STITCH', stitch: 'k', count: 2 }, { kind: 'COLOR', color: 'B' }, { kind: 'EOF' }])
  })

  it('attaches the colour to the stitch, including counted runs', () => {
    const row = block('CO 3\nRow 1 (RS): k1@B, p2@C').rows[0]
    expect(row?.kind === 'row' && row.stitches).toEqual([
      { kind: 'stitch', value: { kind: 'knit' }, color: 'B' },
      { kind: 'repeat', body: [{ kind: 'stitch', value: { kind: 'purl' }, color: 'C' }], times: 2 },
    ])
  })

  it('reads a palette from the header and rejects values that are not hex colours', () => {
    const ok = parseMetadata('---\ncast-on: 2\ncolors: A=#f2e8d5, B=#8b1e3f\n---\n')
    expect(ok.ok && ok.value.metadata?.colors).toEqual({ A: '#f2e8d5', B: '#8b1e3f' })
    expect(parseMetadata('---\ncast-on: 2\ncolors: B="/><script>\n---\n').ok).toBe(false)
    expect(parseMetadata('---\ncast-on: 2\ncolors: B=red\n---\n').ok).toBe(false)
  })

  it('rejects a colour letter the palette does not define', () => {
    const declared = parse('---\ncast-on: 1\ncolors: A=#fff\n---\nRow 1 (RS): k1@B')
    expect(!declared.ok && declared.error.message).toContain("'B'")
    const builtIn = parse('CO 1\nRow 1 (RS): k1@Z')
    expect(!builtIn.ok && builtIn.error.message).toContain("'Z'")
  })

  it('carries colours into the chart layout and tints those cells', () => {
    const b = block('---\ncast-on: 2\ncolors: B=#8b1e3f\n---\nRow 1 (RS): k1, k1@B')
    expect(layoutChart(b).cells.map((c) => [c.col, c.color])).toEqual([[1, undefined], [0, 'B']])
    for (const style of ['standard', 'jis', 'fabric'] as const) {
      expect(renderSvg(b, style)).toContain('fill="#8b1e3f" style="mix-blend-mode:multiply"')
    }
  })

  it('uses the built-in palette when the pattern declares none', () => {
    expect(renderSvg(block('CO 1\nRow 1 (RS): k1@B'))).toContain('style="mix-blend-mode:multiply"')
  })

  it('names the colour in written instructions', () => {
    const b = block('CO 3\nRow 1 (RS): k1@B, p2@C')
    expect(renderText(b, 'en', 'short')).toContain('k1 (B), p2 (C)')
    expect(renderText(b, 'ko', 'prose')).toContain('겉뜨기 (B), 안뜨기 2코 (C)')
  })
})
