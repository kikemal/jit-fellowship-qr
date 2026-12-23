import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, CircleGeometry, DoubleSide,
  Group, LatheGeometry, Mesh, PlaneGeometry, Points, ShaderMaterial, Vector2, Vector3
} from 'three';
import { seededRandom } from './helpers.js';

const SPRAY_COUNT = 70;
const SPRAY_COUNT_LOW = 28;
const FULL_SPREAD = 100; // Reaches past the hills, so no dry edge is left behind.

const passUv = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Shared by every surface the ripple crosses.
export const createWetness = time => ({
  time, wetRadius: { value: 0 }, wetGlow: { value: 0 }
});

/**
 * Lets the ripple recolor an ordinary lit material. This adds a few lines to
 * the material's own shader, so the ground keeps its lights, shadows and fog
 * and there is no extra render pass.
 */
export function wettable(material, wetness) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, wetness);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 groundPoint = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          groundPoint = instanceMatrix * groundPoint;
        #endif
        vGround = (modelMatrix * groundPoint).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float time;
        uniform float wetRadius;
        uniform float wetGlow;
        varying vec2 vGround;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float reach = length(vGround);
        float edge = reach + sin(vGround.x * 1.7 + vGround.y * 0.6) * 0.22 + sin(vGround.y * 2.3) * 0.16;
        float wet = 1.0 - smoothstep(wetRadius - 1.6, wetRadius, edge);
        float grain = dot(diffuseColor.rgb, vec3(0.6, 0.3, 0.1));
        vec3 living = mix(vec3(0.008, 0.085, 0.1), vec3(0.04, 0.25, 0.23), smoothstep(0.2, 0.62, grain));
        living += vec3(0.03, 0.12, 0.11) * exp(-reach * 0.3) * (0.6 + 0.4 * sin(reach * 5.0 - time * 1.8));
        diffuseColor.rgb = mix(diffuseColor.rgb, living, wet);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float crest = smoothstep(wetRadius - 2.0, wetRadius - 0.6, edge) * wet;
        totalEmissiveRadiance += vec3(0.25, 0.75, 0.62) * crest * wetGlow;`);
  };
  return material;
}

// The still or gently ringed surface inside the well.
function createSurface(time, low) {
  const material = new ShaderMaterial({
    uniforms: { time },
    vertexShader: passUv,
    fragmentShader: `
      uniform float time;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float rings = 0.5 + 0.5 * sin(d * 20.0 - time * 2.6);
        vec3 color = mix(vec3(0.09, 0.45, 0.5), vec3(0.72, 0.95, 0.88), (1.0 - d) * 0.55 + rings * 0.16);
        gl_FragColor = vec4(color, 1.0);
      }`
  });
  const surface = new Mesh(new CircleGeometry(0.88, low ? 16 : 24), material);
  surface.rotation.x = -Math.PI / 2;
  return surface;
}

// A narrow ribbon lying on the ground, running from the foot of the well.
function createStream(time) {
  const curve = new CatmullRomCurve3([
    [-0.35, 1.1], [-0.55, 1.5], [-0.3, 1.95], [-0.6, 2.5], [-0.35, 3.1], [-0.75, 3.9]
  ].map(([x, z]) => new Vector3(x, 0.035, z)));
  const steps = 32;
  const positions = [];
  const uvs = [];
  const indices = [];
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const point = curve.getPoint(t);
    const side = curve.getTangent(t).cross(up).normalize().multiplyScalar(0.1 + t * 0.13);
    positions.push(point.x - side.x, point.y, point.z - side.z, point.x + side.x, point.y, point.z + side.z);
    uvs.push(0, t, 1, t);
    if (i < steps) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return new Mesh(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { time, grow: { value: 0 } },
    vertexShader: passUv,
    fragmentShader: `
      uniform float time;
      uniform float grow;
      varying vec2 vUv;
      void main() {
        float across = abs(vUv.x * 2.0 - 1.0);
        float body = 1.0 - smoothstep(0.55, 1.0, across);
        float reveal = 1.0 - smoothstep(grow * 1.12 - 0.12, grow * 1.12, vUv.y);
        float flow = 0.5 + 0.5 * sin(vUv.y * 42.0 - time * 4.0 + sin(vUv.x * 6.0) * 1.4);
        // Light at the source, turning to water as it travels.
        vec3 color = mix(vec3(1.0, 0.9, 0.66), vec3(0.2, 0.6, 0.62), smoothstep(0.0, 0.5, vUv.y));
        gl_FragColor = vec4(color + flow * 0.14, body * reveal * 0.85);
      }`
  }));
}

// Water lifting from the center of the well and curving back into it.
function createFountain(time, low) {
  const outline = [
    [0.2, 0], [0.13, 0.35], [0.11, 0.75], [0.15, 1.08], [0.26, 1.27],
    [0.41, 1.3], [0.55, 1.17], [0.65, 0.88], [0.71, 0.48], [0.74, 0]
  ].map(([r, y]) => new Vector2(r, y));
  return new Mesh(new LatheGeometry(outline, low ? 12 : 18), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { time, grow: { value: 0 } },
    vertexShader: passUv,
    fragmentShader: `
      uniform float time;
      uniform float grow;
      varying vec2 vUv;
      void main() {
        float strands = 0.5 + 0.5 * sin(vUv.x * 56.55 + sin(vUv.y * 9.0 - time * 2.2) * 0.9);
        float flow = 0.5 + 0.5 * sin(vUv.y * 24.0 - time * 4.5 + strands);
        float reveal = 1.0 - smoothstep(grow * 1.15 - 0.15, grow * 1.15, vUv.y);
        float core = 1.0 - smoothstep(0.25, 0.55, vUv.y);
        float alpha = (0.16 + 0.34 * strands * (0.5 + 0.5 * flow) + 0.42 * core) * reveal;
        vec3 color = mix(vec3(0.24, 0.74, 0.76), vec3(1.0, 0.98, 0.9), 0.35 * strands + 0.35 * core + 0.2 * flow);
        gl_FragColor = vec4(color, alpha);
      }`
  }));
}

// Each drop loops along its own arc. The graphics chip works this out, so
// the processor does nothing per drop.
function createSpray(time, pixelRatio) {
  const random = seededRandom(97);
  const seeds = new Float32Array(SPRAY_COUNT * 3).map(() => random());
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(seeds, 3));
  const spray = new Points(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, pixelRatio, grow: { value: 0 } },
    vertexShader: `
      uniform float time;
      uniform float pixelRatio;
      uniform float grow;
      varying float vAlpha;
      void main() {
        vec3 seed = position;
        float life = fract(time * (0.32 + seed.y * 0.2) + seed.z);
        float angle = seed.x * 6.2832;
        float radius = 0.12 + life * (0.55 + seed.y * 0.75);
        float height = 1.25 + life * (0.9 + seed.z * 0.8) - life * life * 2.5;
        vec4 view = modelViewMatrix * vec4(cos(angle) * radius, height * grow, sin(angle) * radius, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = (16.0 + seed.y * 16.0) / -view.z * pixelRatio;
        vAlpha = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.65, 1.0, life)) * grow;
      }`,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float soft = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(0.88, 1.0, 0.96, soft * vAlpha * 0.85);
      }`
  }));
  spray.frustumCulled = false;
  return spray;
}

// A soft round glow that always faces the camera. No texture needed.
function createGlow(color, size, position) {
  const glow = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: { strength: { value: 0 } },
    vertexShader: passUv,
    fragmentShader: `
      uniform float strength;
      varying vec2 vUv;
      void main() {
        float d = 1.0 - smoothstep(0.0, 0.5, length(vUv - 0.5));
        gl_FragColor = vec4(${color}, d * d * strength);
      }`
  }));
  glow.position.set(...position);
  return glow;
}

export function createWater({ time, pixelRatio, wetness, low }) {
  const group = new Group();
  const surface = createSurface(time, low);
  const stream = createStream(time);
  const fountain = createFountain(time, low);
  const spray = createSpray(time, pixelRatio);
  const mercyGlow = createGlow('1.0, 0.76, 0.42', 5, [-1.9, 1, 0.5]);
  const waterGlow = createGlow('0.55, 0.95, 0.85', 4, [0, 1.3, 0]);
  group.add(surface, stream, fountain, spray, mercyGlow, waterGlow);
  let grow = 0;

  return {
    group,
    setMood(mood, camera) {
      const height = 0.08 + mood.level * 0.6;
      surface.visible = mood.level > 0.01;
      surface.position.y = height;

      stream.visible = mood.stream > 0.01;
      stream.material.uniforms.grow.value = mood.stream;

      grow = mood.fountain;
      fountain.visible = grow > 0.01;
      fountain.position.y = spray.position.y = height;
      fountain.scale.y = 0.35 + grow * 0.65;
      fountain.material.uniforms.grow.value = grow;
      spray.material.uniforms.grow.value = grow;

      // Starts slowly around the well, then sweeps out to the horizon.
      wetness.wetRadius.value = mood.spread ** 2.4 * FULL_SPREAD;
      wetness.wetGlow.value = 0.5 * Math.min(1, mood.spread * 5) * (1 - mood.spread);

      mercyGlow.material.uniforms.strength.value = mood.mercy * 0.38;
      waterGlow.material.uniforms.strength.value = grow * 0.32;
      for (const glow of [mercyGlow, waterGlow]) {
        glow.visible = glow.material.uniforms.strength.value > 0.005;
        glow.quaternion.copy(camera.quaternion);
      }
    },
    setQuality({ moving, low }) {
      spray.visible = moving && grow > 0.02;
      spray.geometry.setDrawRange(0, low ? SPRAY_COUNT_LOW : SPRAY_COUNT);
    }
  };
}
