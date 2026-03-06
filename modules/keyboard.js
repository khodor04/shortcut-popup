// Arrow-key navigation + Escape handling.
// To remove: delete this file and its init() call.
import { state, dom } from './state.js';

let cb = {};

export function init(callbacks) {
  cb = callbacks;
  document.addEventListener('keydown', onKey);
}

function onKey(e) {
  if (!state.isExpanded) return;
  if (state.isRecordingHotkey) return;

  const inUrl    = !dom.urlOverlay.classList.contains('hidden');
  const inRename = !dom.renameOverlay.classList.contains('hidden');
  if (inUrl || inRename) return;

  if (e.key === 'Escape') {
    if (!dom.contextMenu.classList.contains('hidden'))   { cb.onHideContextMenu(); return; }
    if (state.isTypeSelectorOpen)                         { cb.onHideTypeSelector(); return; }
    if (state.isSettingsOpen)                             { cb.onHideSettings(); return; }
    cb.onCollapse();
    return;
  }

  const n = state.shortcuts.length;
  if (n === 0) return;

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.kbFocusIdx = (state.kbFocusIdx + 1) % n;
    cb.onNavigate();
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.kbFocusIdx = (state.kbFocusIdx - 1 + n) % n;
    cb.onNavigate();
  } else if (e.key === 'Enter' && state.kbFocusIdx >= 0) {
    e.preventDefault();
    cb.onOpen(state.kbFocusIdx);
  }
}
