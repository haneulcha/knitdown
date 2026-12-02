import type { Pattern, Stitch, StitchKind, StitchSignature } from './types.js'

export const STITCH_SIGNATURES: Record<Exclude<StitchKind, 'cable'>, StitchSignature> = {
  knit:        { consumes: 1, produces: 1, delta: 0 },
  purl:        { consumes: 1, produces: 1, delta: 0 },
  'yarn-over': { consumes: 0, produces: 1, delta: 1 },
  k2tog:       { consumes: 2, produces: 1, delta: -1 },
  ssk:         { consumes: 2, produces: 1, delta: -1 },
  kfb:         { consumes: 1, produces: 2, delta: 1 },
  slip:        { consumes: 1, produces: 1, delta: 0 },
  m1l:         { consumes: 0, produces: 1, delta: 1 },
  m1r:         { consumes: 0, produces: 1, delta: 1 },
  p2tog:       { consumes: 2, produces: 1, delta: -1 },
  ssp:         { consumes: 2, produces: 1, delta: -1 },
  sk2p:        { consumes: 3, produces: 1, delta: -2 },
  'bind-off':  { consumes: 1, produces: 0, delta: -1 },
  'pick-up':   { consumes: 0, produces: 1, delta: 1 },
  bobble:      { consumes: 1, produces: 1, delta: 0 },
  k3tog:       { consumes: 3, produces: 1, delta: -2 },
  sssk:        { consumes: 3, produces: 1, delta: -2 },
  s2kp:        { consumes: 3, produces: 1, delta: -2 },
  ktbl:        { consumes: 1, produces: 1, delta: 0 },
  ptbl:        { consumes: 1, produces: 1, delta: 0 },
}

// Total stitches a sequence takes from the left needle and puts on the right one.
export function workOf(patterns: readonly Pattern[]): { consumes: number; produces: number } {
  let consumes = 0
  let produces = 0
  for (const p of patterns) {
    if (p.kind === 'stitch') {
      const sig = getSignature(p.value)
      consumes += sig.consumes
      produces += sig.produces
    } else if (p.kind === 'repeat') {
      const inner = workOf(p.body)
      consumes += inner.consumes * p.times
      produces += inner.produces * p.times
    }
  }
  return { consumes, produces }
}

export function getSignature(stitch: Stitch): StitchSignature {
  if (stitch.kind === 'cable') {
    return { consumes: stitch.count, produces: stitch.count, delta: 0 }
  }
  return STITCH_SIGNATURES[stitch.kind]
}
