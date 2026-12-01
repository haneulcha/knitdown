import type { PatternMetadata } from './types.js'

// Used when a pattern colours stitches without declaring a palette.
export const DEFAULT_PALETTE: Readonly<Record<string, string>> = {
  A: '#f2e8d5',
  B: '#8b1e3f',
  C: '#2f5d8a',
  D: '#3c7a3c',
}

export function paletteOf(metadata: PatternMetadata | undefined): Readonly<Record<string, string>> {
  return metadata?.colors ?? DEFAULT_PALETTE
}
