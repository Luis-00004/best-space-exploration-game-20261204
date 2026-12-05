// Starlight Cartographer — the discovery log.
// The side panel is the mission's diary: every find lands here with the
// mission-clock time, newest on top, and the newest line flashes so a
// discovery is felt, not just counted.

import { formatClock } from './config.js';

export function createDiscoveryLog(panelElement) {
  const entries = [];
  return {
    entries,
    add(text, kind, clockSeconds) {
      const entry = { text, kind: kind || 'info', at: formatClock(clockSeconds) };
      entries.unshift(entry);
      if (entries.length > 30) entries.pop();
      renderLog(panelElement, entries);
      return entry;
    },
    render() {
      renderLog(panelElement, entries);
    },
  };
}

function renderLog(panelElement, entries) {
  if (!panelElement) return;
  panelElement.innerHTML = '';
  for (const entry of entries) {
    const row = document.createElement('div');
    row.className = 'log-row log-' + entry.kind;
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = entry.at;
    const text = document.createElement('span');
    text.className = 'log-text';
    text.textContent = entry.text;
    row.appendChild(time);
    row.appendChild(text);
    panelElement.appendChild(row);
  }
  const first = panelElement.querySelector('.log-row');
  if (first) {
    first.classList.add('log-flash');
    first.addEventListener('animationend', () => first.classList.remove('log-flash'), { once: true });
  }
}
