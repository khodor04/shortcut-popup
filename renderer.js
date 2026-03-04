'use strict';

// ─── State ────────────────────────────────────────────
let shortcuts = [];
let isExpanded = false;
let contextTargetIdx = null;
let renameTargetIdx = null;
let undoItem = null;
let undoTimer = null;

const UNDO_DURATION = 4000;

// ─── DOM refs ─────────────────────────────────────────
const circle        = document.getElementById('circle');
const panel         = document.getElementById('panel');
const shortcutsList = document.getElementById('shortcuts-list');
const panelEmpty    = document.getElementById('panel-empty');
const btnAdd        = document.getElementById('btn-add');
const btnClose      = document.getElementById('btn-close');
const contextMenu   = document.getElementById('context-menu');
const ctxOpen       = document.getElementById('ctx-open');
const ctxRename     = document.getElementById('ctx-rename');
const ctxRemove     = document.getElementById('ctx-remove');
const renameOverlay = document.getElementById('rename-overlay');
const renameInput   = document.getElementById('rename-input');
const renameCancel  = document.getElementById('rename-cancel');
const renameConfirm = document.getElementById('rename-confirm');
const undoToast     = document.getElementById('undo-toast');
const undoMessage   = document.getElementById('undo-message');
const undoBtn       = document.getElementById('undo-btn');
const undoProgress  = document.getElementById('undo-progress');
const loginToggle   = document.getElementById('login-toggle');

// ─── Height calculation ───────────────────────────────
const HEADER_H    = 43;
const ITEM_H      = 52;
const EMPTY_H     = 110;
const RENAME_H    = 80;
const FOOTER_H    = 44;
const PADDING_H   = 8;
const MIN_H       = 205;
const PANEL_WIDTH = 230;

function getPanelHeight(count, renameOpen = false) {
  const listH = count > 0 ? (count * ITEM_H) + 12 : EMPTY_H;
  const extra  = renameOpen ? RENAME_H : 0;
  return Math.max(MIN_H, HEADER_H + listH + FOOTER_H + PADDING_H + extra);
}

// ─── Render shortcuts list ────────────────────────────
function renderShortcuts() {
  shortcutsList.innerHTML = '';

  if (shortcuts.length === 0) {
    panelEmpty.classList.remove('hidden');
    return;
  }

  panelEmpty.classList.add('hidden');

  shortcuts.forEach((shortcut, index) => {
    const li = document.createElement('li');
    li.className = 'shortcut-item no-drag';
    if (shortcut.valid === false) li.classList.add('broken');
    li.dataset.index = index;
    li.title = shortcut.valid === false
      ? `⚠ Folder not found: ${shortcut.path}`
      : shortcut.path;

    li.innerHTML = `
      <div class="shortcut-item-icon">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M3 7C3 5.9 3.9 5 5 5H10L12 7H19C20.1 7 21 7.9 21 9V17C21 18.1 20.1 19 19 19H5C3.9 19 3 18.1 3 17V7Z" fill="${shortcut.valid === false ? '#ef4444' : '#6366f1'}" opacity="0.85"/>
        </svg>
      </div>
      <div class="shortcut-item-text">
        <div class="shortcut-item-name">${escapeHtml(shortcut.name)}</div>
        <div class="shortcut-item-path">${escapeHtml(shortcut.path)}</div>
      </div>
    `;

    // Left-click: open folder (or warn if broken)
    li.addEventListener('click', (e) => {
      e.stopPropagation();
      if (shortcut.valid === false) {
        li.style.animation = 'none';
        requestAnimationFrame(() => {
          li.style.animation = 'shake 0.35s ease';
        });
        return;
      }
      window.api.openFolder(shortcut.path);
    });

    // Right-click: show context menu
    li.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, index);
    });

    shortcutsList.appendChild(li);
  });
}

// ─── Folder validation ────────────────────────────────
async function validateAndRerenderShortcuts() {
  if (shortcuts.length === 0) return;
  const paths = shortcuts.map(s => s.path);
  const results = await window.api.validateShortcuts(paths);
  let anyChanged = false;
  results.forEach((valid, i) => {
    if (shortcuts[i].valid !== valid) anyChanged = true;
    shortcuts[i].valid = valid;
  });
  if (anyChanged) renderShortcuts();
}

// ─── Expand panel ─────────────────────────────────────
async function expand() {
  if (isExpanded) return;
  isExpanded = true;

  const height = getPanelHeight(shortcuts.length);

  // Resize OS window first so panel has room to appear
  await window.api.resizeWindow(PANEL_WIDTH, height);

  panel.classList.remove('hidden');
  circle.style.opacity = '0';
  circle.style.pointerEvents = 'none';

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      panel.classList.add('visible');
    });
  });
}

// ─── Collapse panel ───────────────────────────────────
function collapse() {
  if (!isExpanded) return;
  isExpanded = false;

  hideContextMenu();
  hideRenameOverlay();
  dismissUndoToast(false); // finalize any pending deletion

  panel.classList.remove('visible');

  setTimeout(async () => {
    panel.classList.add('hidden');
    circle.style.opacity = '1';
    circle.style.pointerEvents = '';
    await window.api.resizeWindow(70, 70);
  }, 180);
}

// ─── Add shortcut ─────────────────────────────────────
async function addShortcut() {
  const folderPath = await window.api.selectFolder();
  if (!folderPath) return;

  const name = folderPath.split(/[\\/]/).filter(Boolean).pop() || folderPath;

  shortcuts.push({ name, path: folderPath, valid: true });
  await window.api.saveShortcuts(shortcuts);
  renderShortcuts();

  const newHeight = getPanelHeight(shortcuts.length);
  await window.api.resizeWindow(PANEL_WIDTH, newHeight);
}

// ─── Context menu ─────────────────────────────────────
function showContextMenu(x, y, index) {
  contextTargetIdx = index;
  hideRenameOverlay();

  const menuW = 154;
  const menuH = 108;
  const safeX = Math.min(x, PANEL_WIDTH - menuW - 4);
  const safeY = Math.min(y, window.innerHeight - menuH - 4);

  contextMenu.style.left = Math.max(4, safeX) + 'px';
  contextMenu.style.top  = Math.max(4, safeY) + 'px';
  contextMenu.classList.remove('hidden');
}

function hideContextMenu() {
  contextMenu.classList.add('hidden');
  contextTargetIdx = null;
}

// ─── Rename overlay ───────────────────────────────────
async function showRenameOverlay(index) {
  renameTargetIdx = index;
  renameInput.value = shortcuts[index].name;
  renameOverlay.classList.remove('hidden');
  renameInput.focus();
  renameInput.select();

  const height = getPanelHeight(shortcuts.length, true);
  await window.api.resizeWindow(PANEL_WIDTH, height);
}

function hideRenameOverlay() {
  renameOverlay.classList.add('hidden');
  renameTargetIdx = null;
}

async function confirmRename() {
  if (renameTargetIdx === null) return;
  const newName = renameInput.value.trim();
  if (newName) {
    shortcuts[renameTargetIdx].name = newName;
    await window.api.saveShortcuts(shortcuts);
    renderShortcuts();
  }
  hideRenameOverlay();

  const height = getPanelHeight(shortcuts.length);
  await window.api.resizeWindow(PANEL_WIDTH, height);
}

// ─── Undo toast ───────────────────────────────────────
function showUndoToast(shortcutName) {
  if (undoTimer) clearTimeout(undoTimer);

  undoMessage.textContent = `"${shortcutName}" removed`;
  undoToast.classList.remove('hidden');

  // Reset and animate progress bar
  undoProgress.style.transition = 'none';
  undoProgress.style.width = '100%';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      undoProgress.style.transition = `width ${UNDO_DURATION}ms linear`;
      undoProgress.style.width = '0%';
    });
  });

  undoTimer = setTimeout(() => dismissUndoToast(false), UNDO_DURATION);
}

async function dismissUndoToast(doUndo) {
  if (undoTimer) {
    clearTimeout(undoTimer);
    undoTimer = null;
  }

  undoToast.classList.add('hidden');

  if (doUndo && undoItem) {
    shortcuts.splice(undoItem.index, 0, undoItem.shortcut);
    await window.api.saveShortcuts(shortcuts);
    renderShortcuts();
    await window.api.resizeWindow(PANEL_WIDTH, getPanelHeight(shortcuts.length));
  }

  undoItem = null;
}

// ─── Login toggle ─────────────────────────────────────
async function initLoginToggle() {
  const settings = await window.api.getLoginItemSettings();
  if (settings.openAtLogin) loginToggle.classList.add('active');

  loginToggle.addEventListener('click', async (e) => {
    e.stopPropagation();
    const enable = !loginToggle.classList.contains('active');
    loginToggle.classList.toggle('active', enable);
    await window.api.setLoginItemSettings(enable);
  });
}

// ─── Utility ──────────────────────────────────────────
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Event bindings ───────────────────────────────────
function bindEvents() {
  // Circle: left-click to expand
  circle.addEventListener('click', (e) => {
    e.stopPropagation();
    expand();
  });

  // Circle: right-click to quit
  circle.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    window.api.quitApp();
  });

  // Close button
  btnClose.addEventListener('click', (e) => {
    e.stopPropagation();
    collapse();
  });

  // Add button
  btnAdd.addEventListener('click', (e) => {
    e.stopPropagation();
    hideContextMenu();
    addShortcut();
  });

  // Context menu: open folder
  ctxOpen.addEventListener('click', () => {
    if (contextTargetIdx === null) return;
    window.api.openFolder(shortcuts[contextTargetIdx].path);
    hideContextMenu();
  });

  // Context menu: rename
  ctxRename.addEventListener('click', () => {
    const idx = contextTargetIdx;
    hideContextMenu();
    if (idx !== null) showRenameOverlay(idx);
  });

  // Context menu: remove (with undo)
  ctxRemove.addEventListener('click', async () => {
    if (contextTargetIdx === null) return;

    const removedShortcut = { ...shortcuts[contextTargetIdx] };
    const removedIndex = contextTargetIdx;

    // Finalize any previous pending undo first
    if (undoItem) dismissUndoToast(false);
    undoItem = { shortcut: removedShortcut, index: removedIndex };

    shortcuts.splice(removedIndex, 1);
    await window.api.saveShortcuts(shortcuts);
    renderShortcuts();
    hideContextMenu();

    const height = getPanelHeight(shortcuts.length);
    await window.api.resizeWindow(PANEL_WIDTH, height);

    showUndoToast(removedShortcut.name);
  });

  // Undo button
  undoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissUndoToast(true);
  });

  // Rename actions
  renameConfirm.addEventListener('click', confirmRename);
  renameCancel.addEventListener('click', async () => {
    hideRenameOverlay();
    const height = getPanelHeight(shortcuts.length);
    await window.api.resizeWindow(PANEL_WIDTH, height);
  });

  renameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmRename();
    if (e.key === 'Escape') {
      hideRenameOverlay();
      window.api.resizeWindow(PANEL_WIDTH, getPanelHeight(shortcuts.length));
    }
  });

  // Click outside context menu to close it
  document.addEventListener('click', (e) => {
    if (!contextMenu.contains(e.target)) hideContextMenu();
  });

  // Click outside panel to collapse
  document.addEventListener('click', (e) => {
    if (isExpanded && !panel.contains(e.target) && !circle.contains(e.target)) {
      collapse();
    }
  });

  contextMenu.addEventListener('click', (e) => e.stopPropagation());

  // Global hotkey: Alt+Shift+S (sent from main process)
  window.api.onTogglePanel(() => {
    if (isExpanded) collapse();
    else expand();
  });
}

// ─── Shake animation (broken shortcut click) ──────────
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20%       { transform: translateX(-5px); }
    40%       { transform: translateX(5px); }
    60%       { transform: translateX(-4px); }
    80%       { transform: translateX(4px); }
  }
`;
document.head.appendChild(shakeStyle);

// ─── Init ─────────────────────────────────────────────
async function init() {
  shortcuts = await window.api.loadShortcuts();
  // Mark all valid initially for fast first render
  shortcuts.forEach(s => { s.valid = true; });
  renderShortcuts();
  bindEvents();
  initLoginToggle();
  // Validate paths in background, re-render if any are broken
  validateAndRerenderShortcuts();
}

document.addEventListener('DOMContentLoaded', init);
