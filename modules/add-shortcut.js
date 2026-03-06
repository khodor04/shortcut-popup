// Type selector dropdown + URL overlay + add folder/app/URL.
// To remove this feature: delete file and its init() call.
import { state, dom } from './state.js';

let onAdd = null;  // callback: async (shortcut) => void

export function init(callbacks) {
  onAdd = callbacks.onAdd;

  dom.btnAdd.addEventListener('click', e => {
    e.stopPropagation();
    if (isTypeSelectorVisible()) hideTypeSelector();
    else showTypeSelector();
  });

  dom.typeFolder.addEventListener('click', () => { hideTypeSelector(); addFolder(); });
  dom.typeApp.addEventListener('click',    () => { hideTypeSelector(); addApp(); });
  dom.typeUrl.addEventListener('click',    () => { hideTypeSelector(); showUrlOverlay(); });
  dom.typeFile.addEventListener('click',   () => { hideTypeSelector(); addFile(); });

  dom.urlCancel.addEventListener('click', hideUrlOverlay);
  dom.urlConfirm.addEventListener('click', confirmUrl);
  dom.urlInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') confirmUrl();
    if (e.key === 'Escape') hideUrlOverlay();
  });
  dom.urlNameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') confirmUrl();
    if (e.key === 'Escape') hideUrlOverlay();
  });

  // Click outside type selector
  document.addEventListener('click', e => {
    if (isTypeSelectorVisible() && !dom.typeSelector.contains(e.target) && e.target !== dom.btnAdd)
      hideTypeSelector();
  });
}

export function isTypeSelectorVisible() { return state.isTypeSelectorOpen; }

export function showTypeSelector() {
  state.isTypeSelectorOpen = true;
  dom.typeSelector.classList.remove('hidden');
}

export function hideTypeSelector() {
  state.isTypeSelectorOpen = false;
  dom.typeSelector.classList.add('hidden');
}

export function hideUrlOverlay() {
  dom.urlOverlay.classList.add('hidden');
}

function showUrlOverlay() {
  dom.urlInput.value = '';
  dom.urlNameInput.value = '';
  dom.urlOverlay.classList.remove('hidden');
  setTimeout(() => dom.urlInput.focus(), 50);
}

async function addFolder() {
  const p = await window.api.selectFolder();
  if (!p) return;
  const name = p.split(/[\\/]/).filter(Boolean).pop() || p;
  await onAdd({ name, path: p, type: 'folder', color: 'indigo', valid: true });
}

async function addApp() {
  const p = await window.api.selectApp();
  if (!p) return;
  const name = p.split(/[\\/]/).filter(Boolean).pop().replace(/\.(exe|lnk|cmd|bat)$/i, '') || p;
  await onAdd({ name, path: p, type: 'app', color: 'green', valid: true });
}

async function addFile() {
  const p = await window.api.selectFile();
  if (!p) return;
  const name = p.split(/[\\/]/).filter(Boolean).pop() || p;
  await onAdd({ name, path: p, type: 'file', color: 'orange', valid: true });
}

async function confirmUrl() {
  let url = dom.urlInput.value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const name = dom.urlNameInput.value.trim() ||
    (() => { try { return new URL(url).hostname; } catch { return url; } })();
  hideUrlOverlay();
  await onAdd({ name, path: url, type: 'url', color: 'blue', valid: true });
}
