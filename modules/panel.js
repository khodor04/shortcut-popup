// Manages the OS window size and panel DOM visibility.
// Does NOT call shortcuts.js or any other feature module.
import { state, dom, CIRCLE_W, CIRCLE_H, PANEL_W, calcPanelHeight } from './state.js';

export function getHeight() {
  return calcPanelHeight(
    state.shortcuts.length,
    state.settings.compact,
    state.isSettingsOpen,
  );
}

export async function resize() {
  await window.api.resizeWindow(PANEL_W, getHeight());
}

export function showPanel() {
  dom.panel.classList.remove('hidden');
  dom.circle.style.opacity = '0';
  dom.circle.style.pointerEvents = 'none';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => dom.panel.classList.add('visible'))
  );
}

export async function hidePanel() {
  dom.panel.classList.remove('visible');
  await new Promise(r => setTimeout(r, 180));
  dom.panel.classList.add('hidden');
  dom.circle.style.opacity = '1';
  dom.circle.style.pointerEvents = '';
  await window.api.resizeWindow(CIRCLE_W, CIRCLE_H);
}
