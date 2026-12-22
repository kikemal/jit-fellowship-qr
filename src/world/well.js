import {
  BackSide, BoxGeometry, CircleGeometry, Color, CylinderGeometry, Group, InstancedMesh, Mesh,
  MeshBasicMaterial, Object3D
} from 'three';
import { lerp, matte, seededRandom, shadowed } from './helpers.js';

const RADIUS = 1.05;
const COURSES = 4;
const COURSE_HEIGHT = 0.21;
const STONES = 15;

export function createWell() {
  const well = new Group();
  const random = seededRandom(7);
  const stones = shadowed(new InstancedMesh(new BoxGeometry(1, 1, 1), matte('#ffffff'), COURSES * STONES));
  const item = new Object3D();
  const color = new Color();
  const dark = new Color('#80684c');
  const light = new Color('#b89c74');
  const width = (Math.PI * 2 * RADIUS) / STONES;

  for (let course = 0; course < COURSES; course++) {
    const rim = course === COURSES - 1;
    for (let i = 0; i < STONES; i++) {
      // Shift every other course by half a stone, like real masonry.
      const angle = ((i + (course % 2) / 2 + (random() - 0.5) * 0.14) / STONES) * Math.PI * 2;
      const radius = RADIUS + (random() - 0.5) * (rim ? 0.12 : 0.06);
      const height = COURSE_HEIGHT * (rim ? lerp(0.75, 1.6, random()) : 1.04);
      item.position.set(Math.sin(angle) * radius, course * COURSE_HEIGHT + height / 2, Math.cos(angle) * radius);
      item.rotation.set((random() - 0.5) * 0.1, angle + (random() - 0.5) * 0.12, (random() - 0.5) * (rim ? 0.2 : 0.05));
      item.scale.set(width * lerp(0.92, 1.08, random()), height, lerp(0.34, 0.44, random()));
      item.updateMatrix();
      const index = course * STONES + i;
      stones.setMatrixAt(index, item.matrix);
      stones.setColorAt(index, color.lerpColors(dark, light, random()));
    }
  }

  // A dark sleeve and floor make the shaft read as deep without cutting the ground.
  const sleeve = new Mesh(
    new CylinderGeometry(RADIUS - 0.1, RADIUS - 0.1, COURSES * COURSE_HEIGHT - 0.1, 20, 1, true),
    matte('#3a2c1f', { side: BackSide })
  );
  sleeve.position.y = (COURSES * COURSE_HEIGHT - 0.1) / 2;
  const depth = new Mesh(new CircleGeometry(RADIUS - 0.1, 20), new MeshBasicMaterial({ color: '#120d09' }));
  depth.rotation.x = -Math.PI / 2;
  depth.position.y = 0.04;

  // The stranger's seat. It is scenery, so it is present from the first scene.
  const seat = shadowed(new Mesh(new BoxGeometry(0.8, 0.44, 0.62), matte('#97795a')));
  seat.position.set(-2, 0.2, 0.5);
  seat.rotation.set(0.03, 1.2, -0.04);

  well.add(stones, sleeve, depth, seat);
  return well;
}
