import { BoxGeometry, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { clamp01, lerp, seededRandom, smoothstep } from './helpers.js';

// A yoke made of separate pieces: an arched beam and two hanging bows.
// Each piece is [x, y, width, height, tilt] relative to the woman's feet.
const arch = x => 1.6 - x * x * 0.22;
const beam = [-0.64, -0.32, 0, 0.32, 0.64].map(x => [x, arch(x), 0.35, 0.25, -x * 0.44]);
const bow = x => [
  [x - 0.15, 1.24, 0.1, 0.5, 0.06],
  [x + 0.15, 1.24, 0.1, 0.5, -0.06],
  [x, 0.98, 0.36, 0.11, 0]
];
const pieces = [...beam, ...bow(-0.52), ...bow(0.52)];

export function createBurden() {
  // Unlit, near-black and slightly see-through, so it reads as a shadow rather
  // than a wooden object.
  const material = new MeshBasicMaterial({ color: '#1b1210', transparent: true });
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 0.12), material, pieces.length);
  mesh.frustumCulled = false; // The pieces move, so the first bounding box would go stale.
  // Behind her shoulders and turned to the scene 5 camera, so she stays in front.
  mesh.position.set(1.95, 0, 0.1);
  mesh.rotation.y = -0.6;

  const random = seededRandom(83);
  const landing = pieces.map(([x], i) => ({
    x: x * 1.25 + (random() - 0.5) * 0.3,
    z: 0.35 + random() * 0.85,
    turn: (random() - 0.5) * 2.4,
    delay: (i % 5) * 0.07 + random() * 0.08
  }));
  const item = new Object3D();

  return {
    mesh,
    setMood({ burden, crack, fall }) {
      mesh.visible = burden > 0.01;
      if (!mesh.visible) return;
      mesh.castShadow = burden > 0.5;
      material.opacity = burden * 0.84;
      pieces.forEach(([x, y, width, height, tilt], i) => {
        const land = landing[i];
        const t = clamp01((fall - land.delay) / 0.55);
        const slide = smoothstep(0, 1, t);
        // Cracks open first: pieces part slightly and tilt before they drop.
        const gap = crack * 0.1;
        item.position.set(
          lerp(x * (1 + gap), land.x, slide),
          lerp(y - crack * 0.03 * (i % 3), 0.05, t * t * (2 - t)),
          land.z * slide
        );
        item.rotation.set(-1.45 * slide, land.turn * slide, tilt + crack * (i % 2 ? 0.09 : -0.09) * (1 - slide));
        item.scale.set(width * (1 - crack * 0.07), height, 1);
        item.updateMatrix();
        mesh.setMatrixAt(i, item.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
