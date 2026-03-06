'use strict';
// ─── Entry point ─────────────────────────────────────────────
// renderer.js is the orchestrator. It imports every module and wires
// them together with callbacks. Individual modules never import each
// other — only state.js. This means you can add or remove a feature
// by adding/removing its import and init() call below.

import { state, dom, initDom }   from './modules/state.js';
import * as Panel                 from './modules/panel.js';
import * as SC                    from './modules/shortcuts.js';
import * as Undo                  from './modules/undo.js';
import * as CtxMenu               from './modules/ctx-menu.js';
import * as AddShortcut           from './modules/add-shortcut.js';
import * as Settings              from './modules/settings.js';
import * as Login                 from './modules/login.js';
import * as Keyboard              from './modules/keyboard.js';
import * as Fade                  from './modules/fade.js';

// ─── Orchestrated actions ─────────────────────────────────────
// These are the only places where multiple modules are called in sequence.

async function expand() {
  if (state.isExpanded) return;
  state.isExpanded = true;
  Fade.stop();
  await Panel.resize();
  Panel.showPanel();
  SC.validateAndRerender();
}

async function collapse() {
  if (!state.isExpanded || state.isPinned) return;
  state.isExpanded = false;
  // Close all sub-panels before hiding
  CtxMenu.hide();
  CtxMenu.hideRename();
  AddShortcut.hideTypeSelector();
  AddShortcut.hideUrlOverlay();
  Settings.hideQuiet();
  Undo.dismiss(false);
  await Panel.hidePanel();
  Fade.restart();
}

/** Called after any shortcut list mutation (add/remove/import/undo). */
async function afterShortcutsChanged() {
  SC.render();
  await Panel.resize();
}

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  initDom();

  // Load persisted data
  state.settings  = await window.api.loadSettings();
  state.shortcuts = await window.api.loadShortcuts();
  state.shortcuts.forEach(s => { s.valid = true; });

  // Apply settings to UI before first render
  Settings.applyToUI();
  SC.render();

  // ── Feature: Undo toast ──────────────────────────────────────
  Undo.init({
    onUndo: afterShortcutsChanged,
  });

  // ── Feature: Context menu + rename ───────────────────────────
  CtxMenu.init({
    onOpen:   idx => SC.open(idx),
    onRename: async (idx, name) => {
      state.shortcuts[idx].name = name;
      await SC.save();
      SC.render();
    },
    onRemove: async idx => {
      if (state.undoItem) Undo.dismiss(false);  // finalize previous undo
      const removed = { ...state.shortcuts[idx] };
      state.undoItem = { shortcut: removed, index: idx };
      state.shortcuts.splice(idx, 1);
      await SC.save();
      await afterShortcutsChanged();
      Undo.show(removed.name);
    },
    onColor: async (idx, color) => {
      state.shortcuts[idx].color = color;
      await SC.save();
      SC.render();
    },
  });

  // ── Feature: Add shortcut (folder / app / URL) ───────────────
  AddShortcut.init({
    onAdd: async shortcut => {
      state.shortcuts.push(shortcut);
      await SC.save();
      await afterShortcutsChanged();
    },
  });

  // ── Feature: Settings overlay ────────────────────────────────
  Settings.init({
    onResize:        () => Panel.resize(),
    onCompactToggle: afterShortcutsChanged,
    onImport: async data => {
      state.shortcuts = data;
      await SC.save();
      await afterShortcutsChanged();
      SC.validateAndRerender();
    },
  });

  // ── Feature: Start with Windows ──────────────────────────────
  Login.init();

  // ── Feature: Keyboard navigation ─────────────────────────────
  Keyboard.init({
    onCollapse:        collapse,
    onHideContextMenu: () => CtxMenu.hide(),
    onHideTypeSelector:() => AddShortcut.hideTypeSelector(),
    onHideSettings:    async () => await Settings.hide(),
    onNavigate:        () => { SC.render(); SC.scrollToFocused(); },
    onOpen:            idx => SC.open(idx),
  });

  // ── Feature: Circle auto-fade ────────────────────────────────
  Fade.init();
  Fade.restart();

  // ── Core: circle + panel wiring ──────────────────────────────
  dom.circle.addEventListener('click', e => { e.stopPropagation(); expand(); });
  dom.circle.addEventListener('contextmenu', e => { e.preventDefault(); window.api.quitApp(); });

  dom.btnClose.addEventListener('click', e => { e.stopPropagation(); collapse(); });

  dom.btnPin.addEventListener('click', e => {
    e.stopPropagation();
    state.isPinned = !state.isPinned;
    dom.btnPin.classList.toggle('active', state.isPinned);
    dom.btnPin.title = state.isPinned ? 'Unpin panel' : 'Pin panel open';
  });

  // Click outside panel → collapse
  document.addEventListener('click', e => {
    if (state.isExpanded && !state.isPinned &&
        !dom.panel.contains(e.target) && !dom.circle.contains(e.target))
      collapse();
  });

  // Global hotkey from main process
  window.api.onTogglePanel(() => { if (state.isExpanded) collapse(); else expand(); });

  // Background validation
  SC.validateAndRerender();
});

// ─── Shake keyframe (injected once) ──────────────────────────
const s = document.createElement('style');
s.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%     { transform: translateX(-5px); }
    40%     { transform: translateX(5px); }
    60%     { transform: translateX(-4px); }
    80%     { transform: translateX(4px); }
  }
`;
document.head.appendChild(s);
