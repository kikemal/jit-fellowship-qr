import { clamp01, smoothstep } from './helpers.js';

// The living-water transformation as a pure function of story position
// (0 = scene 1, 4 = scene 5). Nothing here remembers the past, so Back, Replay
// and rapid taps can never leave the world half changed.
export function moodAt(position) {
  // 0 to 1 while travelling from scene `number` to the next, between two moments of that move.
  const leaving = (number, start, end) => smoothstep(start, end, position - (number - 1));

  return {
    // Arriving at scene 5: the yoke gathers, holds, cracks, and falls.
    burden: leaving(4, 0, 0.2) * (1 - leaving(5, 0, 0.5)),
    crack: leaving(4, 0.4, 0.62),
    fall: clamp01((position - 3 - 0.54) / 0.46),

    // Arriving at scene 6: warm light grows and a small stream appears.
    mercy: leaving(5, 0.05, 0.9) * (1 - 0.45 * leaving(6, 0.2, 1)),
    stream: leaving(5, 0.3, 1),
    softness: 0.45 * leaving(5, 0.1, 1) + 0.55 * leaving(6, 0.1, 1),

    // Arriving at scene 7: the well fills, water rises, and color spreads.
    level: 0.4 * leaving(5, 0.2, 1) + 0.6 * leaving(6, 0, 0.35),
    fountain: leaving(6, 0.12, 0.75) * (1 - 0.3 * leaving(7, 0, 1)) * (1 - leaving(8, 0, 0.75)),
    spread: leaving(6, 0.2, 1),
    living: leaving(6, 0.25, 1),

    // Arriving at scene 8: evening settles and the village lights up.
    evening: leaving(7, 0.1, 0.8),
    village: leaving(7, 0.3, 1)
  };
}
