import type { Pattern, Stitch } from '../domain/types.js'

type Locale = 'ko' | 'en'

const TURN_TEXT = {
  short: { ko: { wrap: '감아 돌리기 (w&t)', plain: '돌리기' }, en: { wrap: 'w&t', plain: 'turn' } },
  prose: { ko: { wrap: '감아서 돌립니다 (w&t).', plain: '돌립니다.' }, en: { wrap: 'Wrap and turn.', plain: 'Turn.' } },
} as const

function rowHeader(row: Pattern & { kind: 'row' }, locale: Locale, style: 'short' | 'prose'): string {
  const n = row.rowNumber ?? ''
  if (row.side === 'round') return locale === 'ko' && style === 'prose' ? `${n}단 (원형): ` : `Rnd ${n}: `
  if (locale === 'ko' && style === 'prose') return `${n}단 (${row.side === 'RS' ? '겉면' : '안면'}): `
  return `Row ${n} (${row.side}): `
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
      return withColor(pattern, locale === 'ko' ? stitchNameKo(pattern.value) : stitchAbbrEn(pattern.value))
    }

    case 'repeat': {
      const { body, times } = pattern
      // Check if body is a single stitch node
      const firstNode = body[0]
      if (body.length === 1 && firstNode !== undefined && firstNode.kind === 'stitch') {
        if (locale === 'ko') {
          const name = stitchNameKo(firstNode.value)
          return withColor(firstNode, `${name} ${times}코`)
        } else {
          const abbr = stitchAbbrEn(firstNode.value)
          return withColor(firstNode, abbr.endsWith('1tbl') ? abbr.replace('1tbl', `${times}tbl`) : `${abbr}${times}`)
        }
      }
      // Multi-stitch repeat
      const inner = body.map(p => renderPattern(p, locale)).join(', ')
      if (locale === 'ko') {
        return `(${inner}) × ${times}회`
      } else {
        return `*${inner}* x${times}`
      }
    }

    case 'row': {
      const items = pattern.stitches.map(p => renderPattern(p, locale))
      if (pattern.turn) items.push(TURN_TEXT.short[locale][pattern.turn])
      return rowHeader(pattern, locale, 'short') + items.join(', ')
    }

    case 'block': {
      const castOnLine = locale === 'ko'
        ? `Cast on: ${pattern.castOn}코`
        : `Cast on: ${pattern.castOn} sts`
      const rows = pattern.rows.map(r => renderPattern(r, locale))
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
      const firstNode = body[0]
      if (body.length === 1 && firstNode !== undefined && firstNode.kind === 'stitch') {
        if (locale === 'ko') {
          const name = stitchNameKo(firstNode.value)
          return withColor(firstNode, `${name} ${times}코`)
        } else {
          const name = stitchNameProseEn(firstNode.value)
          return withColor(firstNode, `${name} ${times}`)
        }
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
  return pattern.kind === 'repeat' && !(pattern.body.length === 1 && pattern.body[0]?.kind === 'stitch')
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
      const firstNode = body[0]
      if (body.length === 1 && firstNode !== undefined && firstNode.kind === 'stitch') {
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

    case 'row': {
      const body = renderRowBodyProse(pattern.stitches, locale)
      const turn = pattern.turn ? ` ${TURN_TEXT.prose[locale][pattern.turn]}` : ''
      return rowHeader(pattern, locale, 'prose') + body + turn
    }

    case 'block': {
      const castOnLine = locale === 'ko'
        ? `${pattern.castOn}코를 만듭니다.`
        : `Cast on ${pattern.castOn} stitches.`
      const rows = pattern.rows.map(r => renderPatternProse(r, locale))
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
