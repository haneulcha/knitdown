import { describe, it, expect } from 'vitest'
import { parse } from '../../src/parser/parser.js'
import { estimateSize } from '../../src/renderer/stats.js'

const size = (gauge: string | null, body: string, castOn = 20) => {
  const header = gauge === null ? `---\ncast-on: ${castOn}\n---\n` : `---\ncast-on: ${castOn}\ngauge: ${gauge}\n---\n`
  const r = parse(header + body)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable('parse failed')
  return estimateSize(r.value)
}

describe('estimateSize', () => {
  it('turns gauge into finished width and height', () => {
    const rows = Array.from({ length: 28 }, (_, i) => `Row ${i + 1} (${i % 2 ? 'WS' : 'RS'}): ${i % 2 ? 'p20' : 'k20'}`).join('\n')
    expect(size('20sts x 28rows / 10cm', rows)).toEqual({ width: 10, height: 10, unit: 'cm' })
  })

  it('uses the widest row, so increases count', () => {
    expect(size('20 sts x 28 rows / 10 cm', 'Row 1 (RS): k10, m1l, k10, m1r', 20)?.width).toBe(11)
  })

  it('reads inches and other common wordings', () => {
    expect(size('18 sts and 24 rows = 4 in', 'Row 1 (RS): k18', 18)).toEqual({ width: 4, height: 0.2, unit: 'in' })
  })

  it('returns null without a usable gauge', () => {
    expect(size(null, 'Row 1 (RS): k20')).toBeNull()
    expect(size('loose', 'Row 1 (RS): k20')).toBeNull()
  })
})
