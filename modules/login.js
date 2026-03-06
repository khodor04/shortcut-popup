// "Start with Windows" toggle feature.
// To remove: delete this file and its init() call.
import { dom } from './state.js';

export async function init() {
  const s = await window.api.getLoginItemSettings();
  dom.loginToggle.classList.toggle('on', s.openAtLogin);

  dom.loginToggle.addEventListener('click', async e => {
    e.stopPropagation();
    const enable = !dom.loginToggle.classList.contains('on');
    dom.loginToggle.classList.toggle('on', enable);
    await window.api.setLoginItemSettings(enable);
  });
}
