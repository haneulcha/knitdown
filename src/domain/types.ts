// === Stitch Types ===

export type StitchKind =
  | 'knit' | 'purl' | 'yarn-over' | 'k2tog' | 'ssk' | 'kfb' | 'slip' | 'cable'
  | 'm1l' | 'm1r' | 'p2tog' | 'ssp' | 'sk2p' | 'bind-off' | 'pick-up' | 'bobble'
  | 'k3tog' | 'sssk' | 's2kp' | 'ktbl' | 'ptbl'

// A round is worked in the round, always from the right side.
export type RowSide = 'RS' | 'WS' | 'round'

// How a short row ends: wrap and turn (w&t) or a plain turn.
export type TurnMethod = 'wrap' | 'plain'

export type Stitch =
  | { readonly kind: Exclude<StitchKind, 'cable'> }
  | { readonly kind: 'cable'; readonly count: number; readonly direction: 'front' | 'back' }

// === Pattern AST ===

export type Pattern =
  | { readonly kind: 'stitch'; readonly value: Stitch; readonly color?: string }
  | { readonly kind: 'repeat'; readonly body: Pattern[]; readonly times: number }
  | { readonly kind: 'row'; readonly stitches: Pattern[]; readonly side: RowSide; readonly rowNumber?: number; readonly turn?: TurnMethod }
  | { readonly kind: 'block'; readonly rows: Pattern[]; readonly castOn: number; readonly metadata?: PatternMetadata }

// === Stitch Signature ===

export type StitchSignature = {
  readonly consumes: number
  readonly produces: number
  readonly delta: number
}

// === Validation ===

export type ValidationError =
  | {
      readonly kind: 'insufficient-stitches'
      readonly needed: number
      readonly available: number
      readonly location: { readonly row: number; readonly position: number }
    }
  | {
      readonly kind: 'count-mismatch'
      readonly expected: number
      readonly actual: number
      readonly row: number
      readonly afterBindOff: boolean
    }

export type PatternMetadata = {
  readonly name?: string
  readonly castOn?: number
  readonly gauge?: string
  readonly yarn?: string
  readonly colors?: Readonly<Record<string, string>>
}

export type MetadataError = {
  readonly message: string
  readonly line: number
}

// === Lexer Tokens ===

export type Token =
  | { readonly kind: 'ROW'; readonly number?: number; readonly last?: number; readonly side?: RowSide }
  | { readonly kind: 'STITCH'; readonly stitch: 'k' | 'p' | 'sl' | 'bo' | 'pu' | 'ktbl' | 'ptbl'; readonly count: number }
  | { readonly kind: 'FIXED_STITCH'; readonly stitch: 'yo' | 'k2tog' | 'ssk' | 'kfb' | 'm1l' | 'm1r' | 'p2tog' | 'ssp' | 'sk2p' | 'mb' | 'k3tog' | 'sssk' | 's2kp' }
  | { readonly kind: 'CAST_ON'; readonly count: number }
  | { readonly kind: 'COLOR'; readonly color: string }
  | { readonly kind: 'TURN'; readonly method: TurnMethod }
  | { readonly kind: 'REP_ROWS'; readonly first: number; readonly last: number }
  | { readonly kind: 'TO_END' }
  | { readonly kind: 'CABLE'; readonly count: number; readonly direction: 'F' | 'B' }
  | { readonly kind: 'REPEAT_START' }
  | { readonly kind: 'REPEAT_END' }
  | { readonly kind: 'TIMES'; readonly count: number }
  | { readonly kind: 'COMMA' }
  | { readonly kind: 'COLON' }
  | { readonly kind: 'EOF' }

export type LexerError = {
  readonly message: string
  readonly position: number
  readonly line: number
}

export type ParseError = {
  readonly message: string
  readonly token?: Token
  readonly row?: number
}
