import { tokenizeWithSpans } from '../src/index.js'
import type { Token, TokenSpan } from '../src/index.js'

export type Segment = { readonly text: string; readonly cls: string | null }

const TOKEN_CLASS: Record<Token['kind'], string | null> = {
  ROW: 'row',
  STITCH: 'stitch',
  FIXED_STITCH: 'stitch',
  CAST_ON: 'cast-on',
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

// On a lexer error, highlight what lexes before the bad character and leave the rest plain.
function lexSpans(body: string): readonly TokenSpan[] {
  const result = tokenizeWithSpans(body)
  if (result.ok) return result.value
  const prefix = tokenizeWithSpans(body.slice(0, result.error.position))
  return prefix.ok ? prefix.value : []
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
  const bodyStart = headerEnd(source)
  const segments: Segment[] = bodyStart > 0 ? [{ text: source.slice(0, bodyStart), cls: 'meta' }] : []
  let cursor = bodyStart
  for (const { token, start, end } of lexSpans(source.slice(bodyStart))) {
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

export function highlightHtml(source: string): string {
  return highlightSegments(source)
    .map(({ text, cls }) => (cls ? `<span class="hl-${cls}">${escapeHtml(text)}</span>` : escapeHtml(text)))
    .join('')
}
