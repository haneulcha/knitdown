import { Result, ok, err } from '../validator/result.js'
import { Token, Pattern, Stitch, ParseError, RowSide, TurnMethod } from '../domain/types.js'
import { tokenize } from './lexer.js'
import { parseMetadata } from './metadata.js'
import { paletteOf } from '../domain/colors.js'
import { workOf } from '../domain/signatures.js'
import { nextNeedle } from '../domain/needle.js'
import type { NeedleState } from '../domain/needle.js'

// Marks a "to end" repeat while parsing; resolveToEnd replaces it with a real count before
// parse() returns, so it never reaches callers.
const TO_END = -1

const isToEnd = (p: Pattern): p is Pattern & { kind: 'repeat' } => p.kind === 'repeat' && p.times === TO_END

type TokenStream = {
  tokens: Token[]
  pos: number
}

function peek(stream: TokenStream): Token {
  return stream.tokens[stream.pos] ?? { kind: 'EOF' }
}

function advance(stream: TokenStream): Token {
  const token = stream.tokens[stream.pos] ?? { kind: 'EOF' }
  stream.pos++
  return token
}

function consume(stream: TokenStream, kind: Token['kind']): Result<Token, ParseError> {
  const token = peek(stream)
  if (token.kind !== kind) {
    return err({ message: `Expected ${kind} but got ${token.kind}`, token })
  }
  advance(stream)
  return ok(token)
}

function mapStitchKind(stitch: 'k' | 'p' | 'sl' | 'bo' | 'pu' | 'ktbl' | 'ptbl'): Stitch {
  switch (stitch) {
    case 'k': return { kind: 'knit' }
    case 'p': return { kind: 'purl' }
    case 'sl': return { kind: 'slip' }
    case 'bo': return { kind: 'bind-off' }
    case 'pu': return { kind: 'pick-up' }
    case 'ktbl': return { kind: 'ktbl' }
    case 'ptbl': return { kind: 'ptbl' }
  }
}

function mapFixedStitch(stitch: 'yo' | 'k2tog' | 'ssk' | 'kfb' | 'm1l' | 'm1r' | 'p2tog' | 'ssp' | 'sk2p' | 'mb' | 'k3tog' | 'sssk' | 's2kp'): Stitch {
  switch (stitch) {
    case 'yo': return { kind: 'yarn-over' }
    case 'k2tog': return { kind: 'k2tog' }
    case 'ssk': return { kind: 'ssk' }
    case 'kfb': return { kind: 'kfb' }
    case 'm1l': return { kind: 'm1l' }
    case 'm1r': return { kind: 'm1r' }
    case 'p2tog': return { kind: 'p2tog' }
    case 'ssp': return { kind: 'ssp' }
    case 'sk2p': return { kind: 'sk2p' }
    case 'mb': return { kind: 'bobble' }
    case 'k3tog': return { kind: 'k3tog' }
    case 'sssk': return { kind: 'sssk' }
    case 's2kp': return { kind: 's2kp' }
  }
}

type StitchNode = Pattern & { kind: 'stitch' }

function colored(stream: TokenStream, node: StitchNode): StitchNode {
  const next = peek(stream)
  if (next.kind !== 'COLOR') return node
  advance(stream)
  return { ...node, color: next.color }
}

function colorsUsed(pattern: Pattern): string[] {
  switch (pattern.kind) {
    case 'stitch': return pattern.color ? [pattern.color] : []
    case 'repeat': return pattern.body.flatMap(colorsUsed)
    case 'row': return pattern.stitches.flatMap(colorsUsed)
    case 'block': return pattern.rows.flatMap(colorsUsed)
  }
}

function parsePatternList(stream: TokenStream): Result<Pattern[], ParseError> {
  const items: Pattern[] = []

  while (true) {
    const token = peek(stream)

    // Stop conditions
    if (token.kind === 'EOF' || token.kind === 'REPEAT_END' || token.kind === 'ROW' || token.kind === 'TURN') {
      break
    }

    if (token.kind === 'TO_END') {
      advance(stream)
      const last = items.pop()
      if (!last) return err({ message: '"to end" needs a stitch or *group* before it', token })
      items.push({ kind: 'repeat', body: last.kind === 'repeat' && last.times === 1 ? last.body : [last], times: TO_END })
      continue
    }

    // Skip commas
    if (token.kind === 'COMMA') {
      advance(stream)
      continue
    }

    // Skip colons (after row header)
    if (token.kind === 'COLON') {
      advance(stream)
      continue
    }

    if (token.kind === 'STITCH') {
      advance(stream)
      const node = colored(stream, { kind: 'stitch', value: mapStitchKind(token.stitch) })
      items.push(token.count > 1 ? { kind: 'repeat', body: [node], times: token.count } : node)
      continue
    }

    if (token.kind === 'FIXED_STITCH') {
      advance(stream)
      items.push(colored(stream, { kind: 'stitch', value: mapFixedStitch(token.stitch) }))
      continue
    }

    if (token.kind === 'CABLE') {
      advance(stream)
      const direction = token.direction === 'F' ? 'front' : 'back'
      items.push(colored(stream, { kind: 'stitch', value: { kind: 'cable', count: token.count, direction } }))
      continue
    }

    if (token.kind === 'REPEAT_START') {
      advance(stream)
      const bodyResult = parsePatternList(stream)
      if (!bodyResult.ok) return bodyResult

      const endResult = consume(stream, 'REPEAT_END')
      if (!endResult.ok) return endResult
      if (bodyResult.value.some(isToEnd)) return err({ message: '"to end" cannot be inside a repeat', token })

      // Optional TIMES token
      let times = 1
      if (peek(stream).kind === 'TIMES') {
        const timesToken = advance(stream)
        if (timesToken.kind === 'TIMES') {
          times = timesToken.count
        }
      }

      items.push({ kind: 'repeat', body: bodyResult.value, times })
      continue
    }

    // Unexpected token
    return err({ message: `Unexpected token: ${token.kind}`, token })
  }

  return ok(items)
}

function parseRow(stream: TokenStream, earlier: readonly Pattern[]): Result<Pattern[], ParseError> {
  const rowToken = peek(stream)
  if (rowToken.kind !== 'ROW') {
    return err({ message: `Expected ROW token but got ${rowToken.kind}`, token: rowToken })
  }
  advance(stream)

  // Optional COLON
  if (peek(stream).kind === 'COLON') {
    advance(stream)
  }

  const rep = peek(stream)
  if (rep.kind === 'REP_ROWS') {
    advance(stream)
    return repeatRows(stream, rowToken, rep, earlier)
  }

  const stitchesResult = parsePatternList(stream)
  if (!stitchesResult.ok) return stitchesResult

  let turnMethod: TurnMethod | undefined
  const turn = peek(stream)
  if (turn.kind === 'TURN') {
    advance(stream)
    const after = peek(stream)
    if (after.kind !== 'ROW' && after.kind !== 'EOF') {
      return err({ message: 'a turn (w&t / turn) must end the row', token: after })
    }
    turnMethod = turn.method
  }

  const first = rowToken.number
  const last = rowToken.last ?? first
  if (first !== undefined && last !== undefined && last < first) {
    return err({ message: `row range ${first}-${last} runs backwards`, token: rowToken })
  }
  if (last !== first && rowToken.side && rowToken.side !== 'round') {
    return err({ message: `rows ${first}-${last} alternate sides; drop (${rowToken.side})`, token: rowToken })
  }
  // Flat rows without a side follow the usual convention that odd rows are right-side rows.
  const sideOf = (n: number | undefined): RowSide => rowToken.side ?? (n !== undefined && n % 2 === 0 ? 'WS' : 'RS')
  return ok(rowNumbers(rowToken).map((n) => ({
    kind: 'row' as const,
    stitches: stitchesResult.value,
    side: sideOf(n),
    rowNumber: n,
    ...(turnMethod && { turn: turnMethod }),
  })))
}

function rowNumbers(rowToken: Token & { kind: 'ROW' }): (number | undefined)[] {
  const first = rowToken.number
  const last = rowToken.last ?? first
  return first === undefined || last === undefined ? [first] : Array.from({ length: last - first + 1 }, (_, i) => first + i)
}

// "Rows 3-6: rep rows 1-2" cycles through the referenced rows, keeping their stitches and sides.
function repeatRows(
  stream: TokenStream,
  rowToken: Token & { kind: 'ROW' },
  rep: Token & { kind: 'REP_ROWS' },
  earlier: readonly Pattern[],
): Result<Pattern[], ParseError> {
  const after = peek(stream)
  if (after.kind !== 'ROW' && after.kind !== 'EOF') {
    return err({ message: 'rep rows must be the whole row', token: after })
  }
  const sources = earlier.filter(
    (r): r is Pattern & { kind: 'row' } => r.kind === 'row' && r.rowNumber !== undefined && r.rowNumber >= rep.first && r.rowNumber <= rep.last,
  )
  if (sources.length !== rep.last - rep.first + 1) {
    return err({ message: `rows ${rep.first}-${rep.last} are not all defined above`, token: rep })
  }
  return ok(rowNumbers(rowToken).map((n, i) => ({ ...sources[i % sources.length]!, rowNumber: n })))
}

// Turns each "to end" into a concrete count from the stitches the row can reach, row by row.
function resolveToEnd(rows: readonly Pattern[], castOn: number): Result<Pattern[], ParseError> {
  let needle: NeedleState = { available: castOn, behind: 0 }
  const resolved: Pattern[] = []
  for (const row of rows) {
    if (row.kind !== 'row') {
      resolved.push(row)
      continue
    }
    const open = row.stitches.filter(isToEnd)
    if (open.length > 1) return err({ message: `row ${row.rowNumber}: only one "to end" per row`, row: row.rowNumber })
    let done = row
    const toEnd = open[0]
    if (toEnd) {
      const left = needle.available - workOf(row.stitches.filter((s) => !isToEnd(s))).consumes
      const unit = workOf(toEnd.body).consumes
      if (unit === 0 || left < 0 || left % unit !== 0) {
        return err({ message: `row ${row.rowNumber}: the "to end" repeat takes ${unit} sts but ${left} sts remain`, row: row.rowNumber })
      }
      done = { ...row, stitches: row.stitches.map((s) => (isToEnd(s) ? { ...s, times: left / unit } : s)) }
    }
    resolved.push(done)
    const work = workOf(done.stitches)
    needle = nextNeedle(needle, { consumed: work.consumes, produced: work.produces, turned: Boolean(done.turn) })
  }
  return ok(resolved)
}

function parseBlock(stream: TokenStream): Result<{ rows: Pattern[]; castOn?: number }, ParseError> {
  const rows: Pattern[] = []

  let castOn: number | undefined
  const first = peek(stream)
  if (first.kind === 'CAST_ON') {
    advance(stream)
    castOn = first.count
    if (peek(stream).kind === 'COLON') advance(stream)
  }

  while (peek(stream).kind !== 'EOF') {
    const rowResult = parseRow(stream, rows)
    if (!rowResult.ok) return rowResult
    rows.push(...rowResult.value)
  }

  return ok({ rows, castOn })
}

export function parse(input: string): Result<Pattern, ParseError> {
  const metaResult = parseMetadata(input)
  if (!metaResult.ok) {
    return err({ message: metaResult.error.message })
  }

  const { metadata, rest } = metaResult.value

  const tokenizeResult = tokenize(rest)
  if (!tokenizeResult.ok) {
    return err({ message: tokenizeResult.error.message })
  }

  const stream: TokenStream = { tokens: tokenizeResult.value, pos: 0 }
  const blockResult = parseBlock(stream)
  if (!blockResult.ok) return blockResult

  const { rows, castOn: inlineCastOn } = blockResult.value
  const headerCastOn = metadata?.castOn
  if (headerCastOn !== undefined && inlineCastOn !== undefined) {
    return err({ message: 'cast-on specified twice (header and CO line)' })
  }
  if (metadata && headerCastOn === undefined && inlineCastOn === undefined) {
    return err({ message: 'Missing required field: cast-on' })
  }

  const castOn = headerCastOn ?? inlineCastOn ?? 0
  const resolvedRows = resolveToEnd(rows, castOn)
  if (!resolvedRows.ok) return resolvedRows
  const palette = paletteOf(metadata ?? undefined)
  const unknown = resolvedRows.value.flatMap(colorsUsed).find((c) => !(c in palette))
  if (unknown) return err({ message: `unknown color '${unknown}' (palette: ${Object.keys(palette).join(', ')})` })
  return ok(metadata ? { kind: 'block', rows: resolvedRows.value, castOn, metadata } : { kind: 'block', rows: resolvedRows.value, castOn })
}
