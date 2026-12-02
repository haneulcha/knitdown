import { tokenizeWithSpans } from '../src/index.js'
import type { Token, TokenSpan } from '../src/index.js'

export type Segment = { readonly text: string; readonly cls: string | null }

const TOKEN_CLASS: Record<Token['kind'], string | null> = {
  ROW: 'row',
  STITCH: 'stitch',
  FIXED_STITCH: 'stitch',
  CAST_ON: 'cast-on',
  COLOR: 'color',
  TURN: 'turn',
  REP_ROWS: 'repeat',
  TO_END: 'repeat',
  CABLE: 'cable',
  REPEAT_START: 'repeat',
  REPEAT_END: 'repeat',
  TIMES: 'repeat',
  COMMA: null,
  COLON: null,
  EOF: null,
}

function headerEnd(source: string): number {
  const leading = source.length - source.trimStart().length
  if (!source.startsWith('---', leading)) return 0
  const closing = source.indexOf('\n---', leading + 3)
  if (closing === -1) return 0
  const lineEnd = source.indexOf('\n', closing + 4)
  return lineEnd === -1 ? source.length : lineEnd + 1
}

type Lexed = { readonly bodyStart: number; readonly spans: readonly TokenSpan[]; readonly errorAt: number | null }

// On a lexer error, keep what lexes before the bad character and remember where it is.
function lex(source: string): Lexed {
  const bodyStart = headerEnd(source)
  const body = source.slice(bodyStart)
  const result = tokenizeWithSpans(body)
  if (result.ok) return { bodyStart, spans: result.value, errorAt: null }
  const prefix = tokenizeWithSpans(body.slice(0, result.error.position))
  return { bodyStart, spans: prefix.ok ? prefix.value : [], errorAt: bodyStart + result.error.position }
}

function plainOrComments(text: string): Segment[] {
  const segments: Segment[] = []
  let last = 0
  for (const match of text.matchAll(/\/\/[^\n]*/g)) {
    if (match.index > last) segments.push({ text: text.slice(last, match.index), cls: null })
    segments.push({ text: match[0], cls: 'comment' })
    last = match.index + match[0].length
  }
  if (last < text.length) segments.push({ text: text.slice(last), cls: null })
  return segments
}

export function highlightSegments(source: string): Segment[] {
  const { bodyStart, spans } = lex(source)
  const segments: Segment[] = bodyStart > 0 ? [{ text: source.slice(0, bodyStart), cls: 'meta' }] : []
  let cursor = bodyStart
  for (const { token, start, end } of spans) {
    if (start === end) continue
    segments.push(...plainOrComments(source.slice(cursor, bodyStart + start)))
    segments.push({ text: source.slice(bodyStart + start, bodyStart + end), cls: TOKEN_CLASS[token.kind] })
    cursor = bodyStart + end
  }
  segments.push(...plainOrComments(source.slice(cursor)))
  return segments
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function lineOf(source: string, offset: number): number {
  let line = 0
  for (let i = source.indexOf('\n'); i !== -1 && i < offset; i = source.indexOf('\n', i + 1)) line++
  return line
}

function errorLines(source: string, errorRows: ReadonlySet<number>): Set<number> {
  const { bodyStart, spans, errorAt } = lex(source)
  const lines = new Set<number>()
  for (const { token, start } of spans) {
    if (token.kind !== 'ROW' || token.number === undefined) continue
    const first = token.number
    const last = token.last ?? first
    if ([...errorRows].some((row) => row >= first && row <= last)) lines.add(lineOf(source, bodyStart + start))
  }
  if (errorAt !== null) lines.add(lineOf(source, errorAt))
  return lines
}

// Rendered line by line so a failing row can be marked as a whole line.
export function highlightHtml(source: string, errorRows: ReadonlySet<number> = new Set()): string {
  const marked = errorLines(source, errorRows)
  const lines: string[][] = [[]]
  for (const { text, cls } of highlightSegments(source)) {
    text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([])
      if (part) lines.at(-1)!.push(cls ? `<span class="hl-${cls}">${escapeHtml(part)}</span>` : escapeHtml(part))
    })
  }
  return lines
    .map((parts, i) => (marked.has(i) ? `<span class="hl-error">${parts.join('')}</span>` : parts.join('')))
    .join('\n')
}
