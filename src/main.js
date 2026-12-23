import './style.css';
import { scenes, labels } from './content.js';

const root = document.documentElement;
const app = document.querySelector('#app');
let index = 0;
let world = null;
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
// `opens` is the scene a button leads to. Screen readers hear it after the
// visible label, for example "ቀጥል, 3 / 9".
function button(text, action, { secondary = false, opens } = {}) {
  const b = el('button', secondary ? 'secondary' : 'primary', text);
  b.type = 'button';
  if (opens !== undefined) b.setAttribute('aria-label', `${text}, ${opens + 1} / ${scenes.length}`);
  b.addEventListener('click', action);
  return b;
}
function go(next) {
  if (next < 0 || next >= scenes.length) return;
  index = next;
  render();
  // Start each scene at the top, and move screen readers to its text.
  window.scrollTo(0, 0);
  document.querySelector('.reader > *').focus({ preventScroll: true });
}
async function share() {
  const url = location.origin + location.pathname;
  if (navigator.share) {
    try { await navigator.share({ title: 'JiT Fellowship', url }); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); document.querySelector('#status').textContent = 'Link copied'; }
  catch { window.prompt(labels.shareFallback, url); }
}
function render() {
  const scene = scenes[index];
  const position = `${index + 1} / ${scenes.length}`;
  app.replaceChildren();
  root.dataset.scene = scene.id;
  const shell = el('div', 'shell');
  shell.dataset.scene = scene.id;
  const header = el('header', 'header');
  header.append(el('span', 'brand', 'JIT FELLOWSHIP'), el('span', 'counter', position));
  const progress = el('progress', 'progress');
  progress.max = scenes.length; progress.value = index + 1;
  progress.setAttribute('aria-label', labels.progress);
  progress.setAttribute('aria-valuetext', position);
  const main = el('main', 'reader');
  if (scene.title) main.append(el('h1', 'title', scene.title));
  if (scene.text) main.append(el('p', 'passage', scene.text));
  main.firstElementChild.tabIndex = -1;
  const nav = el('nav', 'controls'); nav.setAttribute('aria-label', 'Story navigation');
  if (index > 0 && index < scenes.length - 1) nav.append(button(labels.back, () => go(index - 1), { secondary: true, opens: index - 1 }));
  if (index < scenes.length - 1) nav.append(button(scene.button || labels.next, () => go(index + 1), { opens: index + 1 }));
  else nav.append(button(labels.replay, () => go(0), { opens: 0 }), button(labels.share, share, { secondary: true }));
  const status = el('p', 'status'); status.id = 'status'; status.setAttribute('role', 'status');
  shell.append(header, progress, main, nav, status); app.append(shell);
  world?.setScene(index);
}

// Development only: ?fallback=webgl acts as if WebGL is missing, and
// ?fallback=lost drops the graphics context for a few seconds. Vite removes
// this code from production builds.
const testFallback = import.meta.env.DEV ? new URLSearchParams(location.search).get('fallback') : null;

function supportsWebGL() {
  if (import.meta.env.DEV && testFallback === 'webgl') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // Free it straight away.
    return Boolean(gl);
  } catch { return false; }
}
// The 3D world loads after the story, in its own file, so text is never delayed.
// If anything goes wrong, the gradient background simply stays.
async function loadWorld() {
  const container = el('div', 'world');
  container.setAttribute('aria-hidden', 'true');
  const useGradient = () => {
    world = null;
    container.remove();
    root.classList.remove('has-world');
  };
  // Checked before downloading, so phones without WebGL save the data.
  if (!supportsWebGL()) { useGradient(); return; }
  app.before(container);
  try {
    const { createWorld } = await import('./world/index.js');
    world = await createWorld(container, {
      currentScene: () => index,
      onVisible: visible => container.classList.toggle('is-visible', visible),
      onFail: useGradient
    });
  } catch (err) {
    useGradient();
    if (import.meta.env.DEV) console.info('3D background unavailable, using the gradient.', err);
  }
  if (import.meta.env.DEV && testFallback === 'lost' && world) {
    const context = container.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
    setTimeout(() => context.loseContext(), 3000);
    setTimeout(() => context.restoreContext(), 8000);
  }
}

document.addEventListener('keydown', e => {
  // Leave browser shortcuts such as Alt+Left alone.
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
  if (e.key === 'ArrowRight') go(index + 1);
  if (e.key === 'ArrowLeft') go(index - 1);
});

// A swipe must be quick and clearly sideways, so scrolling never turns the page.
// Touches at the screen edge belong to the phone's own back gesture.
const SWIPE_EDGE = 24;
let swipe = null;
document.addEventListener('touchstart', e => {
  const { clientX: x, clientY: y } = e.touches[0];
  const zoomed = (window.visualViewport?.scale ?? 1) > 1.05;
  const usable = e.touches.length === 1 && !zoomed && x > SWIPE_EDGE && x < window.innerWidth - SWIPE_EDGE;
  swipe = usable ? { x, y, time: e.timeStamp } : null;
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!swipe) return;
  const dx = e.changedTouches[0].clientX - swipe.x;
  const dy = e.changedTouches[0].clientY - swipe.y;
  const quick = e.timeStamp - swipe.time < 800;
  swipe = null;
  if (quick && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) go(index + (dx < 0 ? 1 : -1));
}, { passive: true });
document.addEventListener('touchcancel', () => { swipe = null; }, { passive: true });

// Persistent gradient layers. They stay behind the 3D world and carry the
// ochre-to-teal change on their own when WebGL is unavailable.
const backdrop = el('div', 'backdrop');
backdrop.setAttribute('aria-hidden', 'true');
document.body.prepend(backdrop);
// Use the 3D page layout from the start, so text does not move when it arrives.
root.classList.toggle('has-world', 'WebGL2RenderingContext' in window);
render();
// Two frames later the story is on screen, and the heavier work can begin.
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(loadWorld)));
