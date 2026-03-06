// Context menu + inline rename overlay feature.
// To remove: delete this file and its init() call in renderer.js.
import { state, dom, PANEL_W } from './state.js';

let cb = {};  // callbacks injected by renderer.js

export function init(callbacks) {
  cb = callbacks;

  // Listen for right-click events bubbled up from shortcuts.js
  document.addEventListener('sc:contextmenu', e => {
    const { x, y, idx } = e.detail;
    show(x, y, idx);
  });

  dom.ctxOpen.addEventListener('click', () => {
    if (state.contextTargetIdx !== null) cb.onOpen(state.contextTargetIdx);
    hide();
  });

  dom.ctxRename.addEventListener('click', () => {
    const idx = state.contextTargetIdx;
    hide();
    if (idx !== null) showRename(idx);
  });

  dom.ctxRemove.addEventListener('click', () => {
    const idx = state.contextTargetIdx;
    hide();
    if (idx !== null) cb.onRemove(idx);
  });

  dom.contextMenu.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      const idx = state.contextTargetIdx;
      hide();
      if (idx !== null) cb.onColor(idx, dot.dataset.color);
    });
  });

  dom.contextMenu.addEventListener('click', e => e.stopPropagation());

  // Rename overlay
  dom.renameConfirm.addEventListener('click', confirmRename);
  dom.renameCancel.addEventListener('click', hideRename);
  dom.renameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') confirmRename();
    if (e.key === 'Escape') hideRename();
  });

  // Click outside dismisses context menu
  document.addEventListener('click', e => {
    if (!dom.contextMenu.classList.contains('hidden') && !dom.contextMenu.contains(e.target))
      hide();
  });
}

export function show(x, y, idx) {
  state.contextTargetIdx = idx;
  hideRename();

  // Mark active color dot
  const s = state.shortcuts[idx];
  dom.contextMenu.querySelectorAll('.color-dot').forEach(dot => {
    dot.classList.toggle('active', dot.dataset.color === (s.color || 'indigo'));
  });

  const menuW = 154, menuH = 165;
  const safeX = Math.min(x, PANEL_W - menuW - 4);
  const safeY = Math.min(y, window.innerHeight - menuH - 4);
  dom.contextMenu.style.left = Math.max(4, safeX) + 'px';
  dom.contextMenu.style.top  = Math.max(4, safeY) + 'px';
  dom.contextMenu.classList.remove('hidden');
}

export function hide() {
  dom.contextMenu.classList.add('hidden');
  state.contextTargetIdx = null;
}

export function isVisible() {
  return !dom.contextMenu.classList.contains('hidden');
}

// ── Inline rename ──────────────────────────────────────────────
function showRename(idx) {
  state.renameTargetIdx = idx;
  dom.renameInput.value = state.shortcuts[idx].name;
  dom.renameOverlay.classList.remove('hidden');
  dom.renameInput.focus();
  dom.renameInput.select();
}

export function hideRename() {
  dom.renameOverlay.classList.add('hidden');
  state.renameTargetIdx = null;
}

async function confirmRename() {
  const idx = state.renameTargetIdx;
  if (idx === null) return;
  const name = dom.renameInput.value.trim();
  if (name) cb.onRename(idx, name);
  hideRename();
}
