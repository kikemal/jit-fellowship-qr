import { clamp01, lerp, smoothstep } from './helpers.js';

// One entry per scene in content.js, in the same order.
// camera/target: [x, y, z]. woman: [x, z] on the ground. heading: radians.
// womanHere/strangerHere: 0 hidden, 1 present. jarDown: 0 carried, 1 on the ground.
export const shots = [
  // 1. Wide view of the empty well
  { camera: [0.6, 3.1, 12.5], target: [0, 0.8, 0], woman: [6.6, -14], heading: -0.32, womanHere: 0, strangerHere: 0, jarDown: 0 },
  // 2. The woman approaches with her jar
  { camera: [-2.3, 1.9, 7.6], target: [1.3, 0.95, -1], woman: [3.1, -3.2], heading: -0.35, womanHere: 1, strangerHere: 0, jarDown: 0 },
  // 3. The seated stranger is revealed
  { camera: [3.3, 1.9, 7.2], target: [0.15, 0.85, 0.2], woman: [2, -0.4], heading: -1.33, womanHere: 1, strangerHere: 1, jarDown: 0 },
  // 4-6. The camera moves gently around the encounter
  { camera: [0.7, 1.7, 7.6], target: [-0.1, 0.9, 0.3], woman: [1.8, 0.35], heading: -1.53, womanHere: 1, strangerHere: 1, jarDown: 0 },
  { camera: [-3.3, 2.1, 6.9], target: [0, 0.9, 0.2], woman: [1.8, 0.35], heading: -1.53, womanHere: 1, strangerHere: 1, jarDown: 0 },
  { camera: [-0.9, 3.5, 7], target: [0, 0.75, 0.2], woman: [1.8, 0.35], heading: -1.53, womanHere: 1, strangerHere: 1, jarDown: 0 },
  // 7. Close to the well, ready for the water in Task 4
  { camera: [0.6, 3.7, 5.6], target: [0, 0.7, 0.1], woman: [1.8, 0.35], heading: -1.53, womanHere: 1, strangerHere: 1, jarDown: 0 },
  // 8. She leaves the jar and walks to the village
  { camera: [-1.2, 2.3, 7.2], target: [3.9, 1.1, -9.6], woman: [4, -9.5], heading: -3.36, womanHere: 1, strangerHere: 1, jarDown: 1 },
  // 9. A quiet wide view behind the end card
  { camera: [-0.6, 4.2, 14], target: [0.8, 1, -2], woman: [6.2, -19], heading: -3.36, womanHere: 1, strangerHere: 1, jarDown: 1 }
];

// By default every value changes over the whole move. These entries give parts
// of a move their own start and end, so actions happen one after another.
const timing = {
  0: { womanHere: [0, 0.35] },
  1: { strangerHere: [0.35, 0.95] },
  6: { jarDown: [0, 0.32], heading: [0.2, 0.5], woman: [0.32, 1] }
};

const mix = (a, b, t) => Array.isArray(a) ? a.map((value, i) => lerp(value, b[i], t)) : lerp(a, b, t);

// The world is a pure function of story position (0 = scene 1, 1.5 = halfway
// from scene 2 to 3). Going Back is the same path in reverse, so it always
// restores the previous scene exactly.
export function worldAt(position) {
  const from = Math.min(Math.floor(position), shots.length - 2);
  const t = clamp01(position - from);
  const state = {};
  for (const key of Object.keys(shots[from])) {
    const window = timing[from]?.[key];
    state[key] = mix(shots[from][key], shots[from + 1][key], window ? smoothstep(window[0], window[1], t) : t);
  }
  return state;
}
