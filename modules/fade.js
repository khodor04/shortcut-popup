// Circle auto-fade when idle. To remove: delete file and its init() call.
import { state, dom } from './state.js';

export function init() {
  document.addEventListener('mousemove', restart);
}

export function restart() {
  dom.circle.style.opacity = '1';
  clearTimeout(state.fadeTimer);
  if (!state.isExpanded) {
    state.fadeTimer = setTimeout(() => {
      if (!state.isExpanded) dom.circle.style.opacity = '0.35';
    }, 3000);
  }
}

export function stop() {
  clearTimeout(state.fadeTimer);
  dom.circle.style.opacity = '1';
}
