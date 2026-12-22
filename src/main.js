import '@fontsource/noto-serif-ethiopic/400.css';
import './style.css';
import { scenes, labels } from './content.js';

const app = document.querySelector('#app');
let index = 0;
let touchStart = null;
let world = null;
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
function button(text, action, secondary = false) {
  const b = el('button', secondary ? 'secondary' : 'primary', text);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}
function go(next) {
  if (next < 0 || next >= scenes.length) return;
  index = next;
  render();
  document.querySelector('main').focus();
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
  app.replaceChildren();
  document.documentElement.dataset.scene = scene.id;
  const shell = el('div', 'shell');
  shell.dataset.scene = scene.id;
  const header = el('header', 'header');
  header.append(el('span', 'brand', 'JIT FELLOWSHIP'), el('span', 'counter', `${index + 1} / ${scenes.length}`));
  const progress = el('progress', 'progress');
  progress.max = scenes.length; progress.value = index + 1; progress.setAttribute('aria-label', labels.progress);
  const main = el('main', 'reader'); main.tabIndex = -1;
  if (scene.title) main.append(el('h1', 'title', scene.title));
  if (scene.text) main.append(el('p', 'passage', scene.text));
  const nav = el('nav', 'controls'); nav.setAttribute('aria-label', 'Story navigation');
  if (index > 0 && index < scenes.length - 1) nav.append(button(labels.back, () => go(index - 1), true));
  if (index < scenes.length - 1) nav.append(button(scene.button || labels.next, () => go(index + 1)));
  else nav.append(button(labels.replay, () => go(0)), button(labels.share, share, true));
  const status = el('p', 'status'); status.id = 'status'; status.setAttribute('role', 'status');
  shell.append(header, progress, main, nav, status); app.append(shell);
  world?.setScene(index);
}
// The 3D world loads after the story, in its own file, so text is never delayed.
// If WebGL or the download fails, the gradient background simply stays.
async function loadWorld() {
  const container = el('div', 'world');
  container.setAttribute('aria-hidden', 'true');
  app.before(container);
  try {
    const { createWorld } = await import('./world/index.js');
    world = createWorld(container, {
      sceneIndex: index,
      onAvailable: ready => document.documentElement.classList.toggle('has-world', ready)
    });
  } catch (err) {
    container.remove();
    console.info('3D background unavailable, using the gradient instead.', err);
  }
}
document.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') go(index + 1);
  if (e.key === 'ArrowLeft') go(index - 1);
});
document.addEventListener('touchstart', e => { touchStart = e.changedTouches[0].clientX; }, { passive: true });
document.addEventListener('touchend', e => {
  if (touchStart === null) return;
  const delta = e.changedTouches[0].clientX - touchStart;
  if (Math.abs(delta) > 80) go(index + (delta < 0 ? 1 : -1));
  touchStart = null;
}, { passive: true });
// Persistent gradient layers. They stay behind the 3D world and carry the
// ochre-to-teal change on their own when WebGL is unavailable.
const backdrop = el('div', 'backdrop');
backdrop.setAttribute('aria-hidden', 'true');
document.body.prepend(backdrop);
render();
loadWorld();
