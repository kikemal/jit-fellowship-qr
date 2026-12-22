import {
  ACESFilmicToneMapping, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, PerspectiveCamera,
  Scene, Vector3, WebGLRenderer
} from 'three';
import { clamp01, lerp, smoothstep } from './helpers.js';
import { createLandscape, groundHeight, HAZE } from './landscape.js';
import { createWell } from './well.js';
import { createJar, createStranger, createWoman } from './figures.js';
import { shots, worldAt } from './shots.js';

const MAX_PIXEL_RATIO = 1.5;
const MOVE_TIME = 0.7;        // Higher is slower. A move settles in roughly 4x this many seconds.
const AMBIENT_SECONDS = 4;    // Dust and shimmer ease to a stop this long after a move.
const CUT_FADE_MS = 300;      // Matches the canvas opacity transition in style.css.
const SLOW_FRAME_MS = 28;

/**
 * Draws the 3D world into `container`. Throws if WebGL is unavailable; the
 * caller then keeps the plain gradient background.
 */
export function createWorld(container, { sceneIndex = 0, onAvailable = () => {} } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  const canvas = renderer.domElement;
  const time = { value: 0 };
  const pixelRatio = { value: 1 };
  let maxPixelRatio = MAX_PIXEL_RATIO;

  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // Redraw shadows only when something moves.

  const scene = new Scene();
  scene.fog = new Fog(HAZE, 16, 72);
  const camera = new PerspectiveCamera(40, 1, 0.1, 160);

  // A high, strong sun with little fill light gives short, hard noon shadows.
  const sunDirection = new Vector3(3.5, 12, 3);
  const sun = new DirectionalLight('#fff0d0', 3.6);
  sun.target.position.set(1, 0, -3);
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target, new HemisphereLight('#f6dfb4', '#8d6233', 1.3));

  const { group: landscape, shimmer } = createLandscape({ time, pixelRatio, sunDirection });
  const woman = createWoman();
  const stranger = createStranger();
  const jar = createJar();
  scene.add(landscape, createWell(), woman.group, stranger.group, jar.group);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const jarOnGround = new Vector3(1.55, 0, 1.25);
  const jarCarried = new Vector3();
  const jarSwing = new Vector3(1.55, 1.75, 1.25);
  let position = sceneIndex;
  let target = sceneIndex;
  let velocity = 0;
  let ambient = 0;
  let frameId = 0;
  let lastFrame = 0;
  let cutTimer = 0;
  let contextLost = false;
  let slowSamples = [];

  function pose() {
    const state = worldAt(position);
    const [x, z] = state.woman;
    // The step rhythm follows distance walked, and fades out as she stops.
    const walking = clamp01(Math.abs(velocity) * 1.5);
    const stride = Math.hypot(x, z) * 3.2;
    woman.group.position.set(x, groundHeight(x, z) + Math.abs(Math.sin(stride)) * 0.035 * walking, z);
    woman.group.rotation.set(0, state.heading, Math.sin(stride) * 0.02 * walking);
    woman.setPresence(state.womanHere);
    woman.setArm(1 - smoothstep(0.1, 0.8, state.jarDown));
    stranger.setPresence(state.strangerHere);

    // Curve the jar out from her head and down, instead of through her body.
    const t = state.jarDown;
    woman.group.updateMatrixWorld();
    jarCarried.copy(woman.jarAnchor);
    woman.group.localToWorld(jarCarried);
    // Once it is down, it must not follow her as she walks away.
    if (t === 1) jar.group.position.copy(jarOnGround);
    else jar.group.position.set(0, 0, 0)
      .addScaledVector(jarCarried, (1 - t) ** 2)
      .addScaledVector(jarSwing, 2 * t * (1 - t))
      .addScaledVector(jarOnGround, t * t);
    jar.group.rotation.y = lerp(state.heading, 0.6, t);
    jar.setPresence(state.womanHere);

    // Portrait phones see a narrow slice, so widen the lens and step back a little.
    const portrait = clamp01((1.1 - camera.aspect) / 0.6);
    const distance = 1 + portrait * 0.16;
    const [tx, ty, tz] = state.target;
    camera.position.set(
      tx + (state.camera[0] - tx) * distance,
      ty + (state.camera[1] - ty) * distance,
      tz + (state.camera[2] - tz) * distance
    );
    camera.lookAt(tx, ty, tz);
    renderer.shadowMap.needsUpdate = true;
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    pixelRatio.value = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    renderer.setPixelRatio(pixelRatio.value);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const portrait = clamp01((1.1 - camera.aspect) / 0.6);
    camera.fov = lerp(40, 60, portrait);
    // Slide the picture up so the action sits above the story text.
    camera.setViewOffset(width, height, 0, height * lerp(0.13, 0.19, portrait), width, height);
    pose();
    draw();
  }

  function draw() {
    if (contextLost || document.hidden) return;
    shimmer.visible = !reducedMotion.matches && maxPixelRatio === MAX_PIXEL_RATIO;
    renderer.render(scene, camera);
  }

  // Critically damped spring: smooth start and stop, no overshoot, and it stays
  // smooth when a reader presses Next again halfway through a move.
  function advance(dt) {
    const omega = 2 / MOVE_TIME;
    const x = omega * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const offset = position - target;
    const push = (velocity + omega * offset) * dt;
    velocity = (velocity - omega * push) * decay;
    position = target + (offset + push) * decay;
    if (Math.abs(position - target) < 0.0008 && Math.abs(velocity) < 0.002) {
      position = target;
      velocity = 0;
    }
  }

  // On a slow phone, give up the shimmer and some sharpness to stay smooth.
  function watchSpeed(ms) {
    if (maxPixelRatio === 1) return;
    slowSamples.push(ms);
    if (slowSamples.length < 50) return;
    const median = slowSamples.sort((a, b) => a - b)[25];
    slowSamples = [];
    if (median > SLOW_FRAME_MS) { maxPixelRatio = 1; resize(); }
  }

  function frame(now) {
    frameId = 0;
    const elapsed = lastFrame ? now - lastFrame : 16;
    if (lastFrame) watchSpeed(elapsed);
    lastFrame = now;
    const dt = Math.min(elapsed / 1000, 0.05);
    if (position !== target) {
      advance(dt);
      pose();
      ambient = AMBIENT_SECONDS;
    } else {
      ambient = Math.max(0, ambient - dt);
    }
    time.value += dt * smoothstep(0, AMBIENT_SECONDS * 0.75, ambient);
    draw();
    if (position !== target || ambient > 0) wake();
    else lastFrame = 0; // Nothing is moving, so stop drawing until the next scene.
  }

  function wake() {
    if (!frameId && !contextLost && !document.hidden) frameId = requestAnimationFrame(frame);
  }
  function sleep() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
  }
  function jumpTo(index) {
    sleep();
    position = target = index;
    velocity = 0;
    ambient = 0;
    pose();
    draw();
  }

  function setScene(index) {
    const next = Math.min(Math.max(index, 0), shots.length - 1);
    clearTimeout(cutTimer);
    canvas.style.opacity = '';
    if (reducedMotion.matches) { jumpTo(next); return; }
    target = next;
    // A long jump, such as Replay, fades through a cut instead of racing backwards.
    if (Math.abs(position - next) > 2.5) {
      sleep();
      canvas.style.opacity = '0';
      cutTimer = setTimeout(() => {
        jumpTo(next);
        canvas.style.opacity = '';
        ambient = AMBIENT_SECONDS;
        wake();
      }, CUT_FADE_MS);
      return;
    }
    if (!ambient) ambient = AMBIENT_SECONDS;
    wake();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sleep();
    else { draw(); if (position !== target || ambient > 0) wake(); }
  });
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) jumpTo(target); else draw(); });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); // Lets the browser restore the context later.
    contextLost = true;
    sleep();
    onAvailable(false);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    jumpTo(target);
    onAvailable(true);
  });

  container.append(canvas);
  resize();
  new ResizeObserver(resize).observe(container);
  if (!reducedMotion.matches) { ambient = AMBIENT_SECONDS; wake(); }
  onAvailable(true);
  return { setScene };
}
