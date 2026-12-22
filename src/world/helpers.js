import { Mesh, MeshLambertMaterial, CylinderGeometry, LatheGeometry, Vector2, Vector3, DoubleSide } from 'three';

export const clamp01 = t => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (from, to, value) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// Seeded random numbers: the stones look irregular but are identical on every visit.
export function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Lambert is the cheapest lit material; flat shading gives the low-poly look.
export const matte = (color, options = {}) =>
  new MeshLambertMaterial({ color, flatShading: true, ...options });

export function shadowed(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Spins a [radius, height] outline around the vertical axis.
export function lathe(outline, material, segments = 9) {
  material.side = DoubleSide;
  return shadowed(new Mesh(new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), segments), material));
}

// A tapered cylinder joining two points.
export function limb(from, to, startRadius, endRadius, material) {
  const start = new Vector3(...from);
  const direction = new Vector3(...to).sub(start);
  const mesh = shadowed(new Mesh(new CylinderGeometry(endRadius, startRadius, direction.length(), 7), material));
  mesh.position.copy(start).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
  return mesh;
}
