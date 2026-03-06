// Settings overlay: compact mode, hotkey recording, import/export.
// To remove: delete file and its init() call.
import { state, dom } from './state.js';

let cb = {};

export function init(callbacks) {
  cb = callbacks;

  dom.btnSettings.addEventListener('click', async e => {
    e.stopPropagation();
    if (state.isSettingsOpen) await hide();
    else { show(); await cb.onResize(); }
  });

  dom.compactToggle.addEventListener('click', async () => {
    state.settings.compact = !state.settings.compact;
    dom.compactToggle.classList.toggle('on', state.settings.compact);
    dom.panel.classList.toggle('compact', state.settings.compact);
    await window.api.saveSettings(state.settings);
    cb.onCompactToggle();
  });

  dom.hotkeyBadge.addEventListener('click', startRecording);

  dom.importBtn.addEventListener('click', async () => {
    const data = await window.api.importShortcuts();
    if (data) cb.onImport(data);
  });

  dom.exportBtn.addEventListener('click', () => window.api.exportShortcuts());
}

/** Show overlay (no resize — caller must call panel.resize() after). */
export function show() {
  state.isSettingsOpen = true;
  dom.settingsOverlay.classList.remove('hidden');
  dom.btnSettings.classList.add('active');
}

/** Hide overlay and resize window. */
export async function hide() {
  hideQuiet();
  await cb.onResize();
}

/** Hide without triggering a resize (used during collapse). */
export function hideQuiet() {
  state.isSettingsOpen = false;
  dom.settingsOverlay.classList.add('hidden');
  dom.btnSettings.classList.remove('active');
}

// ── Apply saved settings to UI (called on init) ───────────────
export function applyToUI() {
  dom.hotkeyBadge.textContent = state.settings.hotkey;
  dom.compactToggle.classList.toggle('on', state.settings.compact);
  dom.panel.classList.toggle('compact', state.settings.compact);
}

// ── Hotkey recording ──────────────────────────────────────────
function startRecording() {
  if (state.isRecordingHotkey) return;
  state.isRecordingHotkey = true;
  dom.hotkeyBadge.classList.add('recording');
  dom.hotkeyBadge.textContent = 'Press keys…';
  document.addEventListener('keydown', onRecordKey, true);
}

async function onRecordKey(e) {
  e.preventDefault();

  if (e.key === 'Escape') {
    stopRecording();
    dom.hotkeyBadge.textContent = state.settings.hotkey;
    return;
  }

  const ignore = ['Control', 'Alt', 'Shift', 'Meta', 'CapsLock', 'Tab'];
  if (ignore.includes(e.key)) return;

  const mods = [];
  if (e.ctrlKey)  mods.push('Ctrl');
  if (e.altKey)   mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey)  mods.push('Super');

  const keyMap = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
  const key = keyMap[e.key] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  const accelerator = [...mods, key].join('+');

  stopRecording();
  const result = await window.api.setHotkey(accelerator);
  if (result.ok) {
    state.settings.hotkey = accelerator;
    dom.hotkeyBadge.textContent = accelerator;
  } else {
    dom.hotkeyBadge.textContent = state.settings.hotkey;
    dom.hotkeyBadge.style.animation = 'none';
    dom.hotkeyBadge.offsetHeight;
    dom.hotkeyBadge.style.animation = 'shake 0.35s ease';
  }
}

function stopRecording() {
  state.isRecordingHotkey = false;
  dom.hotkeyBadge.classList.remove('recording');
  document.removeEventListener('keydown', onRecordKey, true);
}
