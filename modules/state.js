// ─── Constants ────────────────────────────────────────────────
export const CIRCLE_W   = 70;
export const CIRCLE_H   = 70;
export const PANEL_W    = 230;
export const HEADER_H   = 43;
export const ITEM_H     = 44;
export const ITEM_C_H   = 36;    // compact row height
export const EMPTY_H    = 110;
export const FOOTER_H   = 44;
export const SETTINGS_H = 130;
export const PAD_H      = 8;
export const MIN_H      = 205;
export const UNDO_DUR   = 4000;

export const COLOR_MAP = {
  indigo: '#6366f1', red:    '#ef4444', green:  '#22c55e',
  blue:   '#3b82f6', orange: '#f97316', pink:   '#ec4899',
};

// ─── Shared mutable state ─────────────────────────────────────
export const state = {
  shortcuts:          [],
  settings:           { hotkey: 'Alt+Shift+S', compact: false },
  isExpanded:         false,
  isPinned:           false,
  isSettingsOpen:     false,
  isTypeSelectorOpen: false,
  contextTargetIdx:   null,
  kbFocusIdx:         -1,
  isRecordingHotkey:  false,
  undoItem:           null,
  undoTimer:          null,
  fadeTimer:          null,
};

// ─── DOM refs ─────────────────────────────────────────────────
// All populated once by initDom() after DOMContentLoaded.
export const dom = {};

export function initDom() {
  [
    'circle', 'panel', 'shortcuts-list', 'panel-empty',
    'btn-add', 'btn-close', 'btn-pin', 'btn-settings',
    'context-menu', 'ctx-open', 'ctx-rename', 'ctx-remove',
    'type-selector', 'type-folder', 'type-app', 'type-url', 'type-file',
    'settings-overlay', 'compact-toggle', 'hotkey-badge',
    'import-btn', 'export-btn',
    'url-overlay', 'url-input', 'url-name-input', 'url-cancel', 'url-confirm',
    'rename-overlay', 'rename-input', 'rename-cancel', 'rename-confirm',
    'undo-toast', 'undo-message', 'undo-btn', 'undo-progress',
    'login-toggle',
  ].forEach(id => {
    // 'shortcuts-list' → 'shortcutsList', 'btn-add' → 'btnAdd', etc.
    const key = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    dom[key] = document.getElementById(id);
  });
}

// ─── Utilities ────────────────────────────────────────────────
export function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function getTypeIcon(type, color) {
  const fill = COLOR_MAP[color] || COLOR_MAP.indigo;
  if (type === 'url') {
    return `<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" fill="${fill}" opacity="0.9"/><path d="M2 12h20M12 3a14 14 0 010 18M12 3a14 14 0 000 18" stroke="white" stroke-width="1.5"/></svg>`;
  }
  if (type === 'app') {
    return `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="3" fill="${fill}" opacity="0.9"/><path d="M8 12h8M12 8v8" stroke="white" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (type === 'file') {
    return `<svg viewBox="0 0 24 24" fill="none"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z" fill="${fill}" opacity="0.9"/><path d="M13 2v7h7" stroke="white" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none"><path d="M3 7C3 5.9 3.9 5 5 5H10L12 7H19C20.1 7 21 7.9 21 9V17C21 18.1 20.1 19 19 19H5C3.9 19 3 18.1 3 17V7Z" fill="${fill}" opacity="0.9"/></svg>`;
}

export function calcPanelHeight(count, compact, isSettingsOpen) {
  const listH = count > 0 ? count * (compact ? ITEM_C_H : ITEM_H) + 12 : EMPTY_H;
  let h = HEADER_H + listH + FOOTER_H + PAD_H;
  if (isSettingsOpen) h += SETTINGS_H;
  return Math.max(MIN_H, h);
}
