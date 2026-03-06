// Undo toast feature. To remove: delete this file and its init() call.
import { state, dom, UNDO_DUR } from './state.js';

let afterUndo = null;  // callback: async () => void

export function init({ onUndo }) {
  afterUndo = onUndo;
  dom.undoBtn.addEventListener('click', e => { e.stopPropagation(); dismiss(true); });
}

export function show(name) {
  if (state.undoTimer) clearTimeout(state.undoTimer);

  dom.undoMessage.textContent = `"${name}" removed`;
  dom.undoToast.classList.remove('hidden');

  dom.undoProgress.style.transition = 'none';
  dom.undoProgress.style.width = '100%';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    dom.undoProgress.style.transition = `width ${UNDO_DUR}ms linear`;
    dom.undoProgress.style.width = '0%';
  }));

  state.undoTimer = setTimeout(() => dismiss(false), UNDO_DUR);
}

export async function dismiss(doUndo) {
  if (state.undoTimer) { clearTimeout(state.undoTimer); state.undoTimer = null; }
  dom.undoToast.classList.add('hidden');

  if (doUndo && state.undoItem) {
    const { shortcut, index } = state.undoItem;
    state.shortcuts.splice(index, 0, shortcut);
    state.undoItem = null;
    await afterUndo?.();
  } else {
    state.undoItem = null;
  }
}
