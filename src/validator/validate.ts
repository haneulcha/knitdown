import type { Stitch, Pattern, ValidationError } from '../domain/types.js'
import type { Result } from './result.js'
import { ok, err } from './result.js'
import { getSignature } from '../domain/signatures.js'
import { nextNeedle } from '../domain/needle.js'
import type { NeedleState } from '../domain/needle.js'

// remaining: stitches left on left needle (decreases by consumes)
// output: stitches produced on right needle (increases by produces)
// worked: stitch instructions done so far in the row, so errors can point at the stitch
export type ValidationState = {
  readonly remaining: number
  readonly output: number
  readonly rowNumber: number
  readonly worked: number
}

export function validateStitch(
  stitch: Stitch,
  state: ValidationState,
): Result<ValidationState, ValidationError> {
  const sig = getSignature(stitch)

  if (sig.consumes > state.remaining) {
    return err({
      kind: 'insufficient-stitches',
      needed: sig.consumes,
      available: state.remaining,
      location: { row: state.rowNumber, position: state.worked + 1 },
    })
  }

  return ok({
    remaining: state.remaining - sig.consumes,
    output: state.output + sig.produces,
    rowNumber: state.rowNumber,
    worked: state.worked + 1,
  })
}

function validatePatternRow(
  pattern: Pattern,
  state: ValidationState,
): Result<ValidationState, ValidationError> {
  switch (pattern.kind) {
    case 'stitch':
      return validateStitch(pattern.value, state)

    case 'repeat': {
      let current = state
      for (let t = 0; t < pattern.times; t++) {
        for (const item of pattern.body) {
          const result = validatePatternRow(item, current)
          if (!result.ok) return result
          current = result.value
        }
      }
      return ok(current)
    }

    default:
      return ok(state)
  }
}

function workRow(
  row: Pattern & { kind: 'row' },
  initialCount: number,
): Result<ValidationState, ValidationError> {
  let state: ValidationState = { remaining: initialCount, output: 0, rowNumber: row.rowNumber ?? 0, worked: 0 }

  for (const item of row.stitches) {
    const result = validatePatternRow(item, state)
    if (!result.ok) return result
    state = result.value
  }

  return ok(state)
}

function containsBindOff(patterns: Pattern[]): boolean {
  return patterns.some((p) =>
    p.kind === 'stitch' ? p.value.kind === 'bind-off' : p.kind === 'repeat' && containsBindOff(p.body),
  )
}

// A single leftover stitch in a row with a bind-off is the classic miscount of the stitch
// that stays on the right needle after binding off.
function unworkedError(state: ValidationState, initialCount: number, row: Pattern & { kind: 'row' }): ValidationError {
  return {
    kind: 'count-mismatch',
    expected: initialCount,
    actual: initialCount - state.remaining,
    row: state.rowNumber,
    afterBindOff: state.remaining === 1 && containsBindOff(row.stitches),
  }
}

export function validateRow(
  row: Pattern & { kind: 'row' },
  initialCount: number,
): Result<number, ValidationError> {
  const result = workRow(row, initialCount)
  if (!result.ok) return result
  if (result.value.remaining > 0 && !row.turn) return err(unworkedError(result.value, initialCount, row))
  return ok(result.value.output)
}

export function validateBlock(
  block: Pattern & { kind: 'block' },
): Result<void, ValidationError[]> {
  const errors: ValidationError[] = []
  let needle: NeedleState = { available: block.castOn, behind: 0 }

  for (const row of block.rows) {
    if (row.kind !== 'row') continue
    const typedRow = row as Pattern & { kind: 'row' }
    const result = workRow(typedRow, needle.available)
    if (!result.ok) {
      errors.push(result.error)
      continue
    }
    const { remaining, output } = result.value
    if (remaining > 0 && !typedRow.turn) errors.push(unworkedError(result.value, needle.available, typedRow))
    needle = nextNeedle(needle, { consumed: needle.available - remaining, produced: output, turned: Boolean(typedRow.turn) })
  }

  return errors.length > 0 ? err(errors) : ok(undefined)
}
