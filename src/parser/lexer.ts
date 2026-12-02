import { Result, ok, err } from '../validator/result.js'
import { Token, LexerError } from '../domain/types.js'

export type TokenSpan = { readonly token: Token; readonly start: number; readonly end: number }

export function tokenize(input: string): Result<Token[], LexerError> {
  const result = tokenizeWithSpans(input)
  return result.ok ? ok(result.value.map((span) => span.token)) : result
}

export function tokenizeWithSpans(input: string): Result<TokenSpan[], LexerError> {
  const tokens: Token[] = []
  const spans: TokenSpan[] = []
  let pos = 0
  let line = 1
  let tokenStart = 0

  // Every branch below pushes its token(s) and advances pos, so the tokens added since the
  // last flush cover [tokenStart, pos).
  function flushSpans(): void {
    for (let i = spans.length; i < tokens.length; i++) {
      spans.push({ token: tokens[i]!, start: tokenStart, end: pos })
    }
  }

  function makeError(message: string): Result<TokenSpan[], LexerError> {
    return err({ message, position: pos, line })
  }

  function skipWhitespace(): void {
    while (pos < input.length && /[ \t]/.test(input[pos]!)) {
      pos++
    }
  }

  function skipNewlines(): void {
    while (pos < input.length && (input[pos] === '\n' || input[pos] === '\r')) {
      if (input[pos] === '\n') line++
      pos++
    }
  }

  while (pos < input.length) {
    flushSpans()
    // Skip whitespace and newlines
    skipWhitespace()
    skipNewlines()
    skipWhitespace()
    tokenStart = pos

    if (pos >= input.length) break

    const ch = input[pos]

    // Skip line comments
    if (ch === '/' && input[pos + 1] === '/') {
      while (pos < input.length && input[pos] !== '\n') {
        pos++
      }
      continue
    }

    // Row or round header: "Row 3 (RS)", "Row 4", "Rows 5-10", "Rnd 1", "Rnds 2-12"
    const headerMatch = input.slice(pos).match(/^(Rows?|Rnds?)\s+(\d+)(?:\s*-\s*(\d+))?(?:\s*\((RS|WS)\))?/)
    if (headerMatch) {
      const number = parseInt(headerMatch[2]!, 10)
      const last = headerMatch[3] ? parseInt(headerMatch[3], 10) : undefined
      const side = headerMatch[1]!.startsWith('Rnd') ? 'round' : (headerMatch[4] as 'RS' | 'WS' | undefined)
      tokens.push({ kind: 'ROW', number, ...(last !== undefined && { last }), ...(side && { side }) })
      pos += headerMatch[0].length
      continue
    }

    // Short-row turn at the end of a row: "w&t" or "turn"
    const turnMatch = input.slice(pos).match(/^(w&t|turn)\b/)
    if (turnMatch) {
      tokens.push({ kind: 'TURN', method: turnMatch[1] === 'w&t' ? 'wrap' : 'plain' })
      pos += turnMatch[0].length
      continue
    }

    // "to end": repeat the preceding stitch or group until the row runs out
    const toEndMatch = input.slice(pos).match(/^to\s+end\b/)
    if (toEndMatch) {
      tokens.push({ kind: 'TO_END' })
      pos += toEndMatch[0].length
      continue
    }

    // Repeat earlier rows: "rep rows 1-2", "repeat row 3", "rep rnds 1-4"
    const repRowsMatch = input.slice(pos).match(/^rep(?:eat)?\s+(?:rows?|rnds?)\s+(\d+)(?:\s*-\s*(\d+))?/)
    if (repRowsMatch) {
      const first = parseInt(repRowsMatch[1]!, 10)
      tokens.push({ kind: 'REP_ROWS', first, last: repRowsMatch[2] ? parseInt(repRowsMatch[2], 10) : first })
      pos += repRowsMatch[0].length
      continue
    }

    // Colour letter after a stitch: "@B"
    const colorMatch = input.slice(pos).match(/^@([A-Z])/)
    if (colorMatch) {
      tokens.push({ kind: 'COLOR', color: colorMatch[1]! })
      pos += colorMatch[0].length
      continue
    }

    // Comma
    if (ch === ',') {
      tokens.push({ kind: 'COMMA' })
      pos++
      continue
    }

    // Colon
    if (ch === ':') {
      tokens.push({ kind: 'COLON' })
      pos++
      continue
    }

    // Repeat star
    if (ch === '*') {
      // Lookahead: if this '*' is followed by optional whitespace then 'xN', it's a REPEAT_END
      // followed by a TIMES token. Otherwise it's a REPEAT_START.
      const afterStar = input.slice(pos + 1)
      const closingMatch = afterStar.match(/^[ \t]*(x\d+|to\s+end\b)/)
      if (closingMatch) {
        tokens.push({ kind: 'REPEAT_END' })
        pos++ // consume the '*'
        flushSpans()
        // skip whitespace before xN
        skipWhitespace()
        tokenStart = pos
        const timesMatch2 = input.slice(pos).match(/^x(\d+)/)
        if (timesMatch2) {
          tokens.push({ kind: 'TIMES', count: parseInt(timesMatch2[1]!, 10) })
          pos += timesMatch2[0].length
        }
      } else {
        tokens.push({ kind: 'REPEAT_START' })
        pos++
      }
      continue
    }

    // Times: xN (standalone, not preceded by closing *)
    const timesMatch = input.slice(pos).match(/^x(\d+)/)
    if (timesMatch) {
      tokens.push({ kind: 'TIMES', count: parseInt(timesMatch[1]!, 10) })
      pos += timesMatch[0].length
      continue
    }

    // Cast-on: "CO n" or "Cast on n" — before the cable regex, which also starts with C
    const castOnMatch = input.slice(pos).match(/^(?:CO|Cast on)[ \t]+(\d+)/)
    if (castOnMatch) {
      tokens.push({ kind: 'CAST_ON', count: parseInt(castOnMatch[1]!, 10) })
      pos += castOnMatch[0].length
      continue
    }

    // Cable: C{N}F or C{N}B
    const cableMatch = input.slice(pos).match(/^C(\d+)([FB])/)
    if (cableMatch) {
      tokens.push({
        kind: 'CABLE',
        count: parseInt(cableMatch[1]!, 10),
        direction: cableMatch[2] as 'F' | 'B',
      })
      pos += cableMatch[0].length
      continue
    }

    // Three-into-one decreases — before k2tog / ssk / sk2p would match a prefix
    const tripleMatch = input.slice(pos).match(/^(k3tog|sssk|s2kp)/)
    if (tripleMatch) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: tripleMatch[1] as 'k3tog' | 'sssk' | 's2kp' })
      pos += tripleMatch[0].length
      continue
    }

    // Twisted stitches: "k1tbl", "p2tbl" — before plain k/p
    const tblMatch = input.slice(pos).match(/^([kp])(\d*)tbl/)
    if (tblMatch) {
      const count = tblMatch[2] ? parseInt(tblMatch[2], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: tblMatch[1] === 'k' ? 'ktbl' : 'ptbl', count })
      pos += tblMatch[0].length
      continue
    }

    // Fixed stitches — must check BEFORE simple k/p/sl to avoid partial matches
    // k2tog
    if (input.slice(pos).startsWith('k2tog')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'k2tog' })
      pos += 5
      continue
    }

    // kfb
    if (input.slice(pos).startsWith('kfb')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'kfb' })
      pos += 3
      continue
    }

    // ssk
    if (input.slice(pos).startsWith('ssk')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'ssk' })
      pos += 3
      continue
    }

    // yo
    if (input.slice(pos).startsWith('yo')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'yo' })
      pos += 2
      continue
    }

    // p2tog — before p
    if (input.slice(pos).startsWith('p2tog')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'p2tog' })
      pos += 5
      continue
    }

    // sk2p — before sl
    if (input.slice(pos).startsWith('sk2p')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'sk2p' })
      pos += 4
      continue
    }

    // ssp — before sl
    if (input.slice(pos).startsWith('ssp')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'ssp' })
      pos += 3
      continue
    }

    // m1l
    if (input.slice(pos).startsWith('m1l')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'm1l' })
      pos += 3
      continue
    }

    // m1r
    if (input.slice(pos).startsWith('m1r')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'm1r' })
      pos += 3
      continue
    }

    // MB (bobble)
    if (input.slice(pos).startsWith('MB')) {
      tokens.push({ kind: 'FIXED_STITCH', stitch: 'mb' })
      pos += 2
      continue
    }

    // pu (pick-up) — before p
    const puMatch = input.slice(pos).match(/^pu(\d*)/)
    if (puMatch) {
      const count = puMatch[1] ? parseInt(puMatch[1], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: 'pu', count })
      pos += puMatch[0].length
      continue
    }

    // bo (bind-off)
    const boMatch = input.slice(pos).match(/^bo(\d*)/)
    if (boMatch) {
      const count = boMatch[1] ? parseInt(boMatch[1], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: 'bo', count })
      pos += boMatch[0].length
      continue
    }

    // sl (slip) with optional count — check before 'ssk' would match but ssk handled above
    const slMatch = input.slice(pos).match(/^sl(\d*)/)
    if (slMatch) {
      const count = slMatch[1] ? parseInt(slMatch[1], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: 'sl', count })
      pos += slMatch[0].length
      continue
    }

    // k with optional count
    const kMatch = input.slice(pos).match(/^k(\d*)/)
    if (kMatch) {
      const count = kMatch[1] ? parseInt(kMatch[1], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: 'k', count })
      pos += kMatch[0].length
      continue
    }

    // p with optional count
    const pMatch = input.slice(pos).match(/^p(\d*)/)
    if (pMatch) {
      const count = pMatch[1] ? parseInt(pMatch[1], 10) : 1
      tokens.push({ kind: 'STITCH', stitch: 'p', count })
      pos += pMatch[0].length
      continue
    }

    // Unknown token
    return makeError(`Unexpected character '${ch}' at position ${pos}`)
  }

  flushSpans()
  tokenStart = pos
  tokens.push({ kind: 'EOF' })
  flushSpans()
  return ok(spans)
}
