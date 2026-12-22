import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry,
  DodecahedronGeometry, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, Points,
  ShaderMaterial, SphereGeometry
} from 'three';
import { clamp01, lerp, matte, seededRandom, shadowed, smoothstep } from './helpers.js';

export const HAZE = '#d8b27a';
export const VILLAGE = { x: 13, z: -38 };

// Flat around the well, gently rolling further out.
export function groundHeight(x, z) {
  const roll = Math.sin(x * 0.31) * Math.cos(z * 0.24) * 0.45 + Math.sin(x * 0.13 + z * 0.17) * 0.5;
  return roll * smoothstep(7, 24, Math.hypot(x, z));
}

function distanceToPath(x, z) {
  const t = clamp01((x * VILLAGE.x + z * VILLAGE.z) / (VILLAGE.x ** 2 + VILLAGE.z ** 2));
  return Math.hypot(x - VILLAGE.x * t, z - VILLAGE.z * t);
}

function createGround() {
  const random = seededRandom(11);
  const geometry = new PlaneGeometry(130, 130, 72, 72).rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const dry = new Color('#b9803f');
  const pale = new Color('#d3a263');
  const color = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, groundHeight(x, z));
    const worn = 1 - smoothstep(0.6, 2.6, distanceToPath(x, z));
    color.lerpColors(dry, pale, clamp01(random() * 0.45 + worn * 0.6)).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const ground = new Mesh(geometry, matte('#ffffff', { vertexColors: true }));
  ground.receiveShadow = true;
  return ground;
}

function createRocks() {
  const random = seededRandom(23);
  const rocks = shadowed(new InstancedMesh(new DodecahedronGeometry(1, 0), matte('#94714a'), 46));
  const item = new Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 3.6 + random() ** 1.6 * 24;
    let x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (distanceToPath(x, z) < 1.6) x -= 3.5;
    const size = 0.07 + random() * 0.2 + radius * 0.008;
    item.position.set(x, groundHeight(x, z) + size * 0.15, z);
    item.rotation.set(random() * 3, random() * 3, random() * 3);
    item.scale.set(size * 1.3, size * 0.75, size);
    item.updateMatrix();
    rocks.setMatrixAt(i, item.matrix);
  }
  return rocks;
}

function createHills() {
  const random = seededRandom(37);
  const hills = new InstancedMesh(new ConeGeometry(1, 1, 6), matte('#a97b4b'), 20);
  const item = new Object3D();
  for (let i = 0; i < hills.count; i++) {
    const angle = (i / hills.count) * Math.PI * 2 + random() * 0.2;
    const height = 4 + random() * 5;
    item.position.set(Math.cos(angle) * 58, height / 2 - 1.2, Math.sin(angle) * 58);
    item.rotation.y = random() * 3;
    item.scale.set(10 + random() * 8, height, 8 + random() * 5);
    item.updateMatrix();
    hills.setMatrixAt(i, item.matrix);
  }
  return hills;
}

function createVillage() {
  const village = new Group();
  const wall = matte('#c9995f');
  const roof = matte('#a87545');
  const opening = matte('#4a3323');
  const houses = [
    [-5, 1, 3, 2.2, 2.6], [-1.6, -1.5, 3.4, 3.2, 3], [2.2, 0.6, 2.8, 2.4, 2.6],
    [5.4, -1, 3.2, 2.9, 2.8], [0.4, -5, 3, 4.2, 3], [-4.4, -4.5, 3.4, 3, 3], [8.4, 1, 2.6, 2, 2.4]
  ];
  for (const [x, z, width, height, depth] of houses) {
    const house = new Group();
    const body = new Mesh(new BoxGeometry(width, height, depth), wall);
    body.position.y = height / 2;
    const cap = new Mesh(new BoxGeometry(width + 0.25, 0.22, depth + 0.25), roof);
    cap.position.y = height;
    const door = new Mesh(new BoxGeometry(0.7, 1.4, 0.1), opening);
    door.position.set(width * 0.15, 0.7, depth / 2);
    house.add(body, cap, door);
    house.position.set(x, 0, z);
    house.rotation.y = x * 0.05;
    village.add(house);
  }
  village.position.set(VILLAGE.x, groundHeight(VILLAGE.x, VILLAGE.z) - 0.3, VILLAGE.z);
  return village;
}

function createSky(sunDirection) {
  const sky = new Mesh(new SphereGeometry(110, 24, 12), new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      horizon: { value: new Color(HAZE) },
      zenith: { value: new Color('#a98c62') },
      sun: { value: sunDirection.clone().normalize() }
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      uniform vec3 sun;
      varying vec3 vDirection;
      void main() {
        vec3 direction = normalize(vDirection);
        vec3 color = mix(horizon, zenith, smoothstep(0.02, 0.75, direction.y));
        float facing = max(dot(direction, sun), 0.0);
        color += vec3(1.0, 0.86, 0.6) * (pow(facing, 10.0) * 0.35 + smoothstep(0.9975, 0.9985, facing));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;
  return sky;
}

function createDust(time, pixelRatio) {
  const random = seededRandom(51);
  const count = 130;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([lerp(-9, 9, random()), random() * 4, lerp(-9, 8, random())], i * 3);
    seeds[i] = random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 1));
  const dust = new Points(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, pixelRatio },
    vertexShader: `
      uniform float time;
      uniform float pixelRatio;
      attribute float seed;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x = mod(p.x + 9.0 + time * (0.12 + seed * 0.2), 18.0) - 9.0;
        p.y += sin(time * 0.5 + seed * 40.0) * 0.18;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = min((14.0 + seed * 22.0) / -view.z, 9.0) * pixelRatio;
        // Fade near the wrap edges so grains never pop in or out.
        vAlpha = (0.22 + seed * 0.3) * smoothstep(9.0, 7.0, abs(p.x));
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float soft = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.92, 0.75), soft * vAlpha);
      }`
  }));
  dust.frustumCulled = false;
  return dust;
}

// Wavering bands of light near the horizon. This suggests heat haze without a
// second full-screen render, which would be expensive on phones.
function createShimmer(time) {
  const shimmer = new Mesh(new PlaneGeometry(150, 5), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { time },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 vUv;
      void main() {
        float x = vUv.x * 150.0;
        float bend = sin(x * 1.3 + time * 1.7) * 0.6 + sin(x * 0.47 - time * 1.1);
        float waves = 0.5 + 0.5 * sin(vUv.y * 60.0 - time * 2.4 + bend * 2.2);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        gl_FragColor = vec4(1.0, 0.85, 0.6, fade * (0.06 + waves * 0.045));
      }`
  }));
  shimmer.position.set(0, 1.7, -27);
  return shimmer;
}

export function createLandscape({ time, pixelRatio, sunDirection }) {
  const group = new Group();
  const shimmer = createShimmer(time);
  group.add(
    createSky(sunDirection), createGround(), createRocks(), createHills(), createVillage(),
    createDust(time, pixelRatio), shimmer
  );
  return { group, shimmer };
}
