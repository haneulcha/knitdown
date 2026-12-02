// Where the stitches are between rows. "behind" stitches sit on the right needle at the start
// of the next row and cannot be reached by it; "available" stitches can.
export type NeedleState = { readonly available: number; readonly behind: number }

export type RowWork = { readonly consumed: number; readonly produced: number; readonly turned: boolean }

// A turned (short) row leaves its unworked stitches behind the next row, which works back in
// the other direction and so can reach the stitches that were behind this one. A full row
// ends at the edge with everything on one needle; any stitches it failed to work stay
// available so one mistake does not cascade.
export function nextNeedle(state: NeedleState, row: RowWork): NeedleState {
  const unworked = Math.max(0, state.available - row.consumed)
  return row.turned
    ? { available: row.produced + state.behind, behind: unworked }
    : { available: row.produced + unworked + state.behind, behind: 0 }
}
