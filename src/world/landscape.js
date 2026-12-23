import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry,
  DodecahedronGeometry, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, Points,
  ShaderMaterial, SphereGeometry
} from 'three';
import { clamp01, lerp, matte, seededRandom, shadowed, smoothstep } from './helpers.js';
import { wettable } from './water.js';

export const HAZE = '#d8b27a';
const DUST_COUNT = 130;
const DUST_COUNT_LOW = 60;

// Sky colors for the dry noon, the living water, and the evening after it.
const HORIZON = [HAZE, '#efe2c6', '#e6d3ae'].map(color => new Color(color));
const ZENITH = ['#a98c62', '#2f7f88', '#1b535f'].map(color => new Color(color));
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

function createGround(wetness, low) {
  const random = seededRandom(11);
  const segments = low ? 44 : 72;
  const geometry = new PlaneGeometry(130, 130, segments, segments).rotateX(-Math.PI / 2);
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
  const ground = new Mesh(geometry, wettable(matte('#ffffff', { vertexColors: true }), wetness));
  ground.receiveShadow = true;
  return ground;
}

function createRocks(wetness) {
  const random = seededRandom(23);
  const rocks = shadowed(new InstancedMesh(new DodecahedronGeometry(1, 0), wettable(matte('#94714a'), wetness), 46));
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

function createHills(wetness) {
  const random = seededRandom(37);
  const hills = new InstancedMesh(new ConeGeometry(1, 1, 6), wettable(matte('#a97b4b'), wetness), 20);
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

// A soft halo in front of each doorway, drawn as seven points.
function createLampGlow(lamps, pixelRatio) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(lamps), 3));
  return new Points(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { pixelRatio, strength: { value: 0 } },
    vertexShader: `
      uniform float pixelRatio;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = 1900.0 / -view.z * pixelRatio;
      }`,
    fragmentShader: `
      uniform float strength;
      void main() {
        float d = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(1.0, 0.7, 0.34, d * d * 0.6 * strength);
      }`
  }));
}

// Many boxes sharing one material, drawn in a single call.
function createBoxes(boxes, material) {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, boxes.length);
  boxes.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  return mesh;
}

function createVillage(pixelRatio) {
  const village = new Group();
  const wall = matte('#c9995f');
  const roof = matte('#a87545');
  const opening = matte('#4a3323', { emissive: '#ffb052', emissiveIntensity: 0 });
  const lamps = [];
  const walls = [];
  const roofs = [];
  const openings = [];
  const house = new Object3D();
  const part = new Object3D();
  const place = (list, position, size) => {
    part.position.set(...position);
    part.scale.set(...size);
    part.updateMatrix();
    list.push(house.matrix.clone().multiply(part.matrix));
  };
  const houses = [
    [-5, 1, 3, 2.2, 2.6], [-1.6, -1.5, 3.4, 3.2, 3], [2.2, 0.6, 2.8, 2.4, 2.6],
    [5.4, -1, 3.2, 2.9, 2.8], [0.4, -5, 3, 4.2, 3], [-4.4, -4.5, 3.4, 3, 3], [8.4, 1, 2.6, 2, 2.4]
  ];
  for (const [x, z, width, height, depth] of houses) {
    house.position.set(x, 0, z);
    house.rotation.y = x * 0.05;
    house.updateMatrix();
    place(walls, [0, height / 2, 0], [width, height, depth]);
    place(roofs, [0, height, 0], [width + 0.25, 0.22, depth + 0.25]);
    place(openings, [width * 0.15, 0.7, depth / 2], [0.7, 1.4, 0.1]);
    place(openings, [width * -0.25, height * 0.62, depth / 2], [0.45, 0.5, 0.1]);
    lamps.push(x + width * 0.15, 0.9, z + depth / 2 + 0.4);
  }
  village.add(createBoxes(walls, wall), createBoxes(roofs, roof), createBoxes(openings, opening));
  village.position.set(VILLAGE.x, groundHeight(VILLAGE.x, VILLAGE.z) - 0.3, VILLAGE.z);
  const glow = createLampGlow(lamps, pixelRatio);
  village.add(glow);
  return {
    village,
    setLight(amount) {
      opening.emissiveIntensity = amount * 2.2;
      glow.visible = amount > 0.01;
      glow.material.uniforms.strength.value = amount;
    }
  };
}

function createSky(sunDirection, low) {
  const sky = new Mesh(new SphereGeometry(110, low ? 16 : 24, low ? 8 : 12), new ShaderMaterial({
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
  const count = DUST_COUNT;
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
    uniforms: { time, pixelRatio, strength: { value: 1 } },
    vertexShader: `
      uniform float time;
      uniform float pixelRatio;
      uniform float strength;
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
        vAlpha = (0.22 + seed * 0.3) * (1.0 - smoothstep(7.0, 9.0, abs(p.x))) * strength;
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float soft = 1.0 - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5));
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
    uniforms: { time, strength: { value: 1 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      uniform float strength;
      varying vec2 vUv;
      void main() {
        float x = vUv.x * 150.0;
        float bend = sin(x * 1.3 + time * 1.7) * 0.6 + sin(x * 0.47 - time * 1.1);
        float waves = 0.5 + 0.5 * sin(vUv.y * 60.0 - time * 2.4 + bend * 2.2);
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        gl_FragColor = vec4(1.0, 0.85, 0.6, fade * (0.06 + waves * 0.045) * strength);
      }`
  }));
  shimmer.position.set(0, 1.7, -27);
  return shimmer;
}

export function createLandscape({ time, pixelRatio, sunDirection, wetness, fog, low }) {
  const group = new Group();
  const shimmer = createShimmer(time);
  const sky = createSky(sunDirection, low);
  const dust = createDust(time, pixelRatio);
  const { village, setLight } = createVillage(pixelRatio);
  group.add(sky, createGround(wetness, low), createRocks(wetness), createHills(wetness), village, dust, shimmer);
  const blend = (target, [dry, living, evening], mood) =>
    target.lerpColors(dry, living, mood.living).lerp(evening, mood.evening);

  return {
    group,
    setMood(mood) {
      blend(sky.material.uniforms.horizon.value, HORIZON, mood);
      blend(sky.material.uniforms.zenith.value, ZENITH, mood);
      fog.color.copy(sky.material.uniforms.horizon.value);
      // Water settles the dust and cools the air.
      dust.material.uniforms.strength.value = 1 - mood.living * 0.75;
      shimmer.material.uniforms.strength.value = 1 - mood.living;
      setLight(mood.village);
    },
    setQuality({ moving, low }) {
      shimmer.visible = moving && !low && shimmer.material.uniforms.strength.value > 0.01;
      dust.geometry.setDrawRange(0, low ? DUST_COUNT_LOW : DUST_COUNT);
    }
  };
}
