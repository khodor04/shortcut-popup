// Shortcut data operations and list rendering.
// Does NOT resize the window — call panel.resize() after mutations.
import { state, dom, escHtml, getTypeIcon } from './state.js';

export function count() { return state.shortcuts.length; }

export async function save() {
  await window.api.saveShortcuts(
    state.shortcuts.map(({ valid, ...rest }) => rest)
  );
}

export function render() {
  dom.shortcutsList.innerHTML = '';
  dom.panelEmpty.classList.toggle('hidden', state.shortcuts.length > 0);
  if (state.shortcuts.length === 0) return;

  state.shortcuts.forEach((s, i) => {
    const li = document.createElement('li');
    li.className = 'shortcut-item no-drag';
    if (s.color) li.classList.add(`si-color-${s.color}`);
    if (s.valid === false) li.classList.add('broken');
    if (i === state.kbFocusIdx) li.classList.add('kb-focused');
    li.dataset.index = i;
    li.title = s.valid === false ? `⚠ Not found: ${s.path}` : s.path;

    li.innerHTML = `
      <div class="shortcut-item-icon">${getTypeIcon(s.type || 'folder', s.color || 'indigo')}</div>
      <div class="shortcut-item-text">
        <div class="shortcut-item-name">${escHtml(s.name)}</div>
        ${s.type !== 'url' ? `<div class="shortcut-item-path">${escHtml(s.path)}</div>` : ''}
      </div>
      ${s.type === 'file' ? '<div class="drag-handle" title="Drag to use in other apps">⠿</div>' : ''}
    `;

    li.addEventListener('click', e => { e.stopPropagation(); open(i); });

    if (s.type === 'file') {
      li.draggable = true;
      li.classList.add('draggable');
      li.addEventListener('dragstart', e => {
        e.preventDefault();            // stop browser's default drag
        window.api.startDrag(s.path);  // initiate native OS drag
      });
    }
    // Bubble up context menu request via CustomEvent — ctx-menu.js listens.
    li.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      document.dispatchEvent(new CustomEvent('sc:contextmenu', {
        detail: { x: e.clientX, y: e.clientY, idx: i }
      }));
    });

    dom.shortcutsList.appendChild(li);
  });
}

export function scrollToFocused() {
  const el = dom.shortcutsList.querySelector('.kb-focused');
  if (el) el.scrollIntoView({ block: 'nearest' });
}

export async function validateAndRerender() {
  if (state.shortcuts.length === 0) return;
  const paths = state.shortcuts.map(s => s.type === 'url' ? null : s.path);
  const results = await window.api.validateShortcuts(paths);
  let changed = false;
  results.forEach((v, i) => {
    if (state.shortcuts[i].valid !== v) changed = true;
    state.shortcuts[i].valid = v;
  });
  if (changed) render();
}

export function open(i) {
  const s = state.shortcuts[i];
  if (!s) return;
  if (s.valid === false) {
    const li = dom.shortcutsList.querySelector(`[data-index="${i}"]`);
    if (li) { li.style.animation = 'none'; li.offsetHeight; li.style.animation = 'shake 0.35s ease'; }
    return;
  }
  window.api.openShortcut({ type: s.type || 'folder', path: s.path });
}
