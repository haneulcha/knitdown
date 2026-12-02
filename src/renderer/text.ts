import type { Pattern, Stitch, StitchKind } from '../domain/types.js'

type Locale = 'ko' | 'en'

// Stitches written with a count (k8, sl2, k2tbl). Others (k2tog, yo, MB) repeat as *k2tog* x8.
const COUNTED_EN: Partial<Record<StitchKind, (n: number) => string>> = {
  knit: (n) => `k${n}`,
  purl: (n) => `p${n}`,
  slip: (n) => `sl${n}`,
  'bind-off': (n) => `bo${n}`,
  'pick-up': (n) => `pu${n}`,
  ktbl: (n) => `k${n}tbl`,
  ptbl: (n) => `p${n}tbl`,
}

// A repeat of one countable stitch reads as a run of stitches ("k8", "겉뜨기 8코").
function countedRun(pattern: Pattern): (Pattern & { kind: 'stitch' }) | null {
  if (pattern.kind !== 'repeat' || pattern.body.length !== 1) return null
  const only = pattern.body[0]
  return only?.kind === 'stitch' && only.value.kind in COUNTED_EN ? only : null
}

const TURN_TEXT = {
  short: { ko: { wrap: '감아 돌리기 (w&t)', plain: '돌리기' }, en: { wrap: 'w&t', plain: 'turn' } },
  prose: { ko: { wrap: '감아서 돌립니다 (w&t).', plain: '돌립니다.' }, en: { wrap: 'Wrap and turn.', plain: 'Turn.' } },
} as const

type RowNode = Pattern & { kind: 'row' }

function rowHeader(row: RowNode, locale: Locale, style: 'short' | 'prose', last?: number): string {
  const n = row.rowNumber ?? ''
  const range = last !== undefined && last !== row.rowNumber
  const nums = range ? `${n}-${last}` : `${n}`
  const koProse = locale === 'ko' && style === 'prose'
  if (row.side === 'round') return koProse ? `${nums}단 (원형): ` : `${range ? 'Rnds' : 'Rnd'} ${nums}: `
  if (range) return koProse ? `${nums}단: ` : `Rows ${nums}: `
  if (koProse) return `${n}단 (${row.side === 'RS' ? '겉면' : '안면'}): `
  return `Row ${n} (${row.side}): `
}

// A folded range must read back with the same sides, so flat rows fold only when they follow
// the odd-RS / even-WS convention that a range header implies.
const followsRangeConvention = (row: RowNode) =>
  row.side === 'round' || (row.rowNumber !== undefined && row.side === (row.rowNumber % 2 === 0 ? 'WS' : 'RS'))

type Folded =
  | { readonly kind: 'rows'; readonly row: Pattern; last?: number }
  | { readonly kind: 'cycle'; readonly row: RowNode; readonly last: number; readonly from: number; readonly to: number }

const stitchKey = (row: RowNode) => JSON.stringify([row.turn, row.stitches])
const contentKey = (row: RowNode) => JSON.stringify([row.side, row.turn, row.stitches])

// Folds rows for written output: identical neighbours become one range, and a run that
// cycles through the 2-4 rows before it becomes "rep rows a-b".
function foldRows(rows: readonly Pattern[]): Folded[] {
  const folded: Folded[] = []
  let i = 0
  while (i < rows.length) {
    const row = rows[i]!
    const prev = folded.at(-1)
    if (
      row.kind === 'row' && prev?.kind === 'rows' && prev.row.kind === 'row' && prev.last !== undefined &&
      row.rowNumber === prev.last + 1 &&
      (row.side === 'round') === (prev.row.side === 'round') &&
      followsRangeConvention(row) && followsRangeConvention(prev.row) &&
      stitchKey(row) === stitchKey(prev.row)
    ) {
      prev.last = row.rowNumber
      i++
      continue
    }
    const cycle = row.kind === 'row' ? findCycle(rows, i) : null
    if (cycle) {
      folded.push(cycle.entry)
      i = cycle.end
      continue
    }
    folded.push({ kind: 'rows', row, last: row.kind === 'row' ? row.rowNumber : undefined })
    i++
  }
  return folded
}

function findCycle(rows: readonly Pattern[], start: number): { entry: Folded; end: number } | null {
  const asRow = (k: number) => {
    const r = rows[k]
    return r?.kind === 'row' && r.rowNumber !== undefined ? r : null
  }
  for (let period = 2; period <= 4 && period <= start; period++) {
    let end = start
    while (true) {
      const here = asRow(end)
      const source = asRow(end - period)
      const before = asRow(end - 1)
      if (!here || !source || !before || here.rowNumber !== before.rowNumber! + 1 || contentKey(here) !== contentKey(source)) break
      end++
    }
    const first = asRow(start)
    const last = asRow(end - 1)
    const from = asRow(start - period)
    const to = asRow(start - 1)
    if (end - start >= period && first && last && from && to) {
      return { entry: { kind: 'cycle', row: first, last: last.rowNumber!, from: from.rowNumber!, to: to.rowNumber! }, end }
    }
  }
  return null
}

function renderCycle(entry: Folded & { kind: 'cycle' }, locale: Locale, style: 'short' | 'prose'): string {
  const round = entry.row.side === 'round'
  const span = `${entry.row.rowNumber}-${entry.last}`
  const source = `${entry.from}-${entry.to}`
  if (style === 'prose' && locale === 'ko') return `${span}단: ${source}단을 반복합니다.`
  if (style === 'prose') return `${round ? 'Rnds' : 'Rows'} ${span}: repeat ${round ? 'rounds' : 'rows'} ${source}.`
  if (locale === 'ko') return `${round ? 'Rnds' : 'Rows'} ${span}: ${source}단 반복`
  return `${round ? 'Rnds' : 'Rows'} ${span}: rep ${round ? 'rnds' : 'rows'} ${source}`
}

function renderRowShort(row: RowNode, locale: Locale, last?: number): string {
  const items = row.stitches.map(p => renderPattern(p, locale))
  if (row.turn) items.push(TURN_TEXT.short[locale][row.turn])
  return rowHeader(row, locale, 'short', last) + items.join(', ')
}

function renderRowProse(row: RowNode, locale: Locale, last?: number): string {
  const body = renderRowBodyProse(row.stitches, locale)
  const turn = row.turn ? ` ${TURN_TEXT.prose[locale][row.turn]}` : ''
  return rowHeader(row, locale, 'prose', last) + body + turn
}

function withColor(node: Pattern, text: string): string {
  return node.kind === 'stitch' && node.color ? `${text} (${node.color})` : text
}

function stitchNameKo(stitch: Stitch): string {
  switch (stitch.kind) {
    case 'knit': return '겉뜨기'
    case 'purl': return '안뜨기'
    case 'yarn-over': return '걸기코'
    case 'k2tog': return '오른코 줄이기'
    case 'ssk': return '왼코 줄이기'
    case 'kfb': return '앞뒤 겉뜨기'
    case 'slip': return '걸러뜨기'
    case 'cable': return `${stitch.count}코 ${stitch.direction === 'front' ? '앞' : '뒤'} 케이블`
    case 'm1l': return '왼쪽 늘리기'
    case 'm1r': return '오른쪽 늘리기'
    case 'p2tog': return '안뜨기 오른코 줄이기'
    case 'ssp': return '안뜨기 왼코 줄이기'
    case 'sk2p': return '중앙 줄이기'
    case 'bind-off': return '코 마무리'
    case 'pick-up': return '코 줍기'
    case 'bobble': return '방울뜨기'
    case 'k3tog': return '오른코 3코 모아뜨기'
    case 'sssk': return '왼코 3코 모아뜨기'
    case 's2kp': return '중심 3코 모아뜨기'
    case 'ktbl': return '겉 꼬아뜨기'
    case 'ptbl': return '안 꼬아뜨기'
  }
}

function stitchAbbrEn(stitch: Stitch): string {
  switch (stitch.kind) {
    case 'knit': return 'k'
    case 'purl': return 'p'
    case 'yarn-over': return 'yo'
    case 'k2tog': return 'k2tog'
    case 'ssk': return 'ssk'
    case 'kfb': return 'kfb'
    case 'slip': return 'sl'
    case 'cable': return `C${stitch.count}${stitch.direction === 'front' ? 'F' : 'B'}`
    case 'm1l': return 'm1l'
    case 'm1r': return 'm1r'
    case 'p2tog': return 'p2tog'
    case 'ssp': return 'ssp'
    case 'sk2p': return 'sk2p'
    case 'bind-off': return 'bo'
    case 'pick-up': return 'pu'
    case 'bobble': return 'MB'
    case 'k3tog': return 'k3tog'
    case 'sssk': return 'sssk'
    case 's2kp': return 's2kp'
    case 'ktbl': return 'k1tbl'
    case 'ptbl': return 'p1tbl'
  }
}

function renderPattern(pattern: Pattern, locale: Locale): string {
  switch (pattern.kind) {
    case 'stitch': {
      return withColor(pattern, locale === 'ko' ? stitchNameKo(pattern.value) : (COUNTED_EN[pattern.value.kind]?.(1) ?? stitchAbbrEn(pattern.value)))
    }

    case 'repeat': {
      const { body, times } = pattern
      const firstNode = countedRun(pattern)
      if (firstNode) {
        return withColor(firstNode, locale === 'ko'
          ? `${stitchNameKo(firstNode.value)} ${times}코`
          : COUNTED_EN[firstNode.value.kind]!(times))
      }
      // Multi-stitch repeat
      const inner = body.map(p => renderPattern(p, locale)).join(', ')
      if (locale === 'ko') {
        return `(${inner}) × ${times}회`
      } else {
        return `*${inner}* x${times}`
      }
    }

    case 'row':
      return renderRowShort(pattern, locale)

    case 'block': {
      const castOnLine = locale === 'ko'
        ? `Cast on: ${pattern.castOn}코`
        : `Cast on: ${pattern.castOn} sts`
      const rows = foldRows(pattern.rows).map((f) =>
        f.kind === 'cycle' ? renderCycle(f, locale, 'short') : f.row.kind === 'row' ? renderRowShort(f.row, locale, f.last) : renderPattern(f.row, locale))
      return [castOnLine, ...rows].join('\n')
    }
  }
}

export type TextStyle = 'short' | 'prose'

function stitchNameProseEn(stitch: Stitch): string {
  switch (stitch.kind) {
    case 'knit': return 'knit'
    case 'purl': return 'purl'
    case 'yarn-over': return 'yarn over'
    case 'k2tog': return 'knit 2 together'
    case 'ssk': return 'slip slip knit'
    case 'kfb': return 'knit front and back'
    case 'slip': return 'slip'
    case 'cable': return `${stitch.count}-stitch ${stitch.direction} cable`
    case 'm1l': return 'make 1 left'
    case 'm1r': return 'make 1 right'
    case 'p2tog': return 'purl 2 together'
    case 'ssp': return 'slip slip purl'
    case 'sk2p': return 'slip 1, k2tog, pass slipped stitch over'
    case 'bind-off': return 'bind off'
    case 'pick-up': return 'pick up'
    case 'bobble': return 'make bobble'
    case 'k3tog': return 'knit 3 together'
    case 'sssk': return 'slip slip slip knit'
    case 's2kp': return 'slip 2 together, knit 1, pass slipped stitches over'
    case 'ktbl': return 'knit through the back loop'
    case 'ptbl': return 'purl through the back loop'
  }
}

// Renders a repeat's body item as a fragment (no sentence terminator)
function renderRepeatBodyItemProse(pattern: Pattern, locale: Locale): string {
  switch (pattern.kind) {
    case 'stitch': {
      return withColor(pattern, locale === 'ko' ? stitchNameKo(pattern.value) : stitchNameProseEn(pattern.value))
    }
    case 'repeat': {
      const { body, times } = pattern
      const firstNode = countedRun(pattern)
      if (firstNode) {
        return withColor(firstNode, locale === 'ko'
          ? `${stitchNameKo(firstNode.value)} ${times}코`
          : `${stitchNameProseEn(firstNode.value)} ${times}`)
      }
      const inner = body.map(p => renderRepeatBodyItemProse(p, locale)).join(', ')
      return inner
    }
    default:
      return renderPatternProse(pattern, locale)
  }
}

function objectParticle(word: string): '을' | '를' {
  const syllable = word.charCodeAt(word.length - 1) - 0xac00
  return syllable >= 0 && syllable < 11172 && syllable % 28 !== 0 ? '을' : '를'
}

function isMultiStitchRepeat(pattern: Pattern): boolean {
  return pattern.kind === 'repeat' && countedRun(pattern) === null
}

// Consecutive stitches and counted runs share one sentence; a multi-stitch repeat is its own sentence.
function renderRowBodyProse(items: Pattern[], locale: Locale): string {
  const sentences: string[] = []
  let run: string[] = []
  const flush = () => {
    if (run.length === 0) return
    const joined = run.join(', ')
    sentences.push(locale === 'ko' ? `${joined}${objectParticle(joined)} 뜹니다.` : `${joined}.`)
    run = []
  }
  for (const item of items) {
    if (isMultiStitchRepeat(item)) {
      flush()
      sentences.push(renderPatternProse(item, locale))
    } else {
      run.push(renderRepeatBodyItemProse(item, locale))
    }
  }
  flush()
  return sentences.join(' ')
}

function renderPatternProse(pattern: Pattern, locale: Locale): string {
  switch (pattern.kind) {
    case 'stitch': {
      return withColor(pattern, locale === 'ko' ? stitchNameKo(pattern.value) : stitchNameProseEn(pattern.value))
    }

    case 'repeat': {
      const { body, times } = pattern
      const firstNode = countedRun(pattern)
      if (firstNode) {
        if (locale === 'ko') {
          const name = stitchNameKo(firstNode.value)
          return withColor(firstNode, `${name} ${times}코를 뜹니다.`)
        } else {
          const name = stitchNameProseEn(firstNode.value)
          return withColor(firstNode, `${name} ${times}.`)
        }
      }
      // Multi-stitch repeat: render body items as fragments
      const inner = body.map(p => renderRepeatBodyItemProse(p, locale)).join(', ')
      if (locale === 'ko') {
        return `${inner}${objectParticle(inner)} ${times}번 반복합니다.`
      } else {
        return `Repeat ${inner} a total of ${times} times.`
      }
    }

    case 'row':
      return renderRowProse(pattern, locale)

    case 'block': {
      const castOnLine = locale === 'ko'
        ? `${pattern.castOn}코를 만듭니다.`
        : `Cast on ${pattern.castOn} stitches.`
      const rows = foldRows(pattern.rows).map((f) =>
        f.kind === 'cycle' ? renderCycle(f, locale, 'prose') : f.row.kind === 'row' ? renderRowProse(f.row, locale, f.last) : renderPatternProse(f.row, locale))
      return [castOnLine, ...rows].join('\n')
    }
  }
}

export function renderText(pattern: Pattern, locale: 'ko' | 'en', style: TextStyle = 'short'): string {
  if (style === 'prose') {
    return renderPatternProse(pattern, locale)
  }
  return renderPattern(pattern, locale)
}
