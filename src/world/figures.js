import { Group, IcosahedronGeometry, Mesh, TorusGeometry, Vector3 } from 'three';
import { lathe, limb, matte, shadowed } from './helpers.js';

// alphaHash dissolves a figure grain by grain, so it seems to emerge from the
// dust. Ordinary transparency would show the overlapping shapes inside the robe.
const cloth = color => matte(color, { alphaHash: true });

function addPresence(group) {
  const materials = new Set();
  const meshes = [];
  group.traverse(node => {
    if (node.isMesh) { meshes.push(node); materials.add(node.material); }
  });
  return amount => {
    group.visible = amount > 0.01;
    for (const material of materials) material.opacity = amount;
    for (const mesh of meshes) mesh.castShadow = amount > 0.5;
  };
}

// Faces are plain shapes on purpose: the figures stay silhouettes, not portraits.
function face(material, y) {
  const mesh = shadowed(new Mesh(new IcosahedronGeometry(0.115, 1), material));
  mesh.position.set(0, y, 0.065);
  return mesh;
}

export function createWoman() {
  const group = new Group();
  const robe = cloth('#5b3a45');
  const veil = cloth('#56647a');
  const skin = cloth('#6b4530');

  group.add(
    lathe([[0.35, 0], [0.31, 0.25], [0.23, 0.85], [0.2, 1.05], [0.22, 1.28], [0.12, 1.42], [0, 1.45]], robe),
    lathe([[0.29, 1], [0.255, 1.28], [0.16, 1.43], [0.17, 1.58], [0.115, 1.69], [0, 1.72]], veil),
    face(skin, 1.55),
    limb([0.21, 1.3, 0], [0.25, 0.82, 0.08], 0.075, 0.05, robe)
  );

  // This arm pivots at the shoulder: raised to steady the jar, lowered without it.
  const arm = new Group();
  arm.position.set(-0.2, 1.3, 0);
  arm.add(limb([0, 0, 0], [0, -0.32, 0], 0.075, 0.06, robe), limb([0, -0.3, 0], [0, -0.56, 0], 0.045, 0.035, skin));
  group.add(arm);

  return {
    group,
    setPresence: addPresence(group),
    setArm: raised => { arm.rotation.set(raised * 0.35, 0, -0.12 - raised * 2.8); },
    jarAnchor: new Vector3(0, 1.7, 0)
  };
}

export function createJar() {
  const group = new Group();
  const clay = cloth('#a8562f');
  group.add(lathe([[0, 0], [0.1, 0], [0.185, 0.16], [0.17, 0.29], [0.075, 0.39], [0.075, 0.44], [0.11, 0.48]], clay, 10));
  for (const side of [-1, 1]) {
    const handle = shadowed(new Mesh(new TorusGeometry(0.065, 0.016, 5, 8), clay));
    handle.position.set(side * 0.125, 0.36, 0);
    group.add(handle);
  }
  return { group, setPresence: addPresence(group) };
}

export function createStranger() {
  const group = new Group();
  const robe = cloth('#c8b08a');
  const mantle = cloth('#6a5238');
  const skin = cloth('#6b4530');

  const lap = limb([0, 0.52, 0], [0, 0.5, 0.5], 0.21, 0.18, robe);
  lap.scale.x = 1.35;
  const shins = limb([0, 0, 0.52], [0, 0.6, 0.44], 0.25, 0.18, robe);
  shins.scale.x = 1.2;
  group.add(
    lathe([[0.28, 0.4], [0.25, 0.7], [0.24, 0.98], [0.13, 1.19], [0, 1.22]], robe),
    lathe([[0.31, 0.72], [0.28, 1.02], [0.165, 1.19], [0.17, 1.34], [0.11, 1.45], [0, 1.48]], mantle),
    face(skin, 1.32), lap, shins,
    limb([0.22, 1.02, 0.02], [0.14, 0.68, 0.32], 0.1, 0.075, mantle),
    limb([-0.22, 1.02, 0.02], [-0.14, 0.68, 0.32], 0.1, 0.075, mantle)
  );
  group.position.set(-2, 0, 0.5);
  group.rotation.y = 1.45;
  return { group, setPresence: addPresence(group) };
}
