import './resultActions.css';

export const actionPaths = {
  replay: 'M3 4h18v13H3z M8 21h8 M10 8l5 2.5-5 2.5z',
  card: 'M2 4h20v16H2z M12 7l1.5 3 3.5.5-2.5 2.4.6 3.5-3.1-1.7-3.1 1.7.6-3.5L7 10.5l3.5-.5z',
  play: 'M6 3.5 20 12 6 20.5z',
  settings: 'M3 7h3m6 0h9M3 17h9m6 0h3M6 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0m6 10a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  crystal: 'M3 9l4-5h10l4 5-9 12zM3 9h18M9 9l3 12 3-12',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2',
  book: 'M12 6C10 4 6 3 2 4v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-4-1-8 0-10 2v15',
  map: 'M2 5.8 8.5 3l7 2.8L22 3v15.2L15.5 21l-7-2.8L2 21z M8.5 3v15.2m7-12.4V21',
  retry: 'M3.5 4.5v6h6M4 10a8.5 8.5 0 1 1 .5 6',
  share: 'M12 14V2.5m-4.5 4.6L12 2.5l4.5 4.6M6 10H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1',
  whatsapp: 'M3 21l1.3-4.8a9 9 0 1 1 3.6 3.5zM8 8c0 4 4 8 8 8m-8-8 1.3 2M16 16l-2-1.3',
  copy: 'M10 6V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-1M5 8h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z',
  next: 'M3 12h17m-7-7 7 7-7 7',
  download: 'M12 2v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  close: 'M6 6l12 12M18 6 6 18',
  ok: 'M4 12l5 5L20 6',
};

export type ActionIcon = keyof typeof actionPaths;

export function actionIcon(icon: ActionIcon) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', actionPaths[icon]);
  svg.append(path);
  return svg;
}

// Use the same ink and stroke on both buttons and real links. Only the label is spoken.
export function resultAction<K extends 'button' | 'a'>(tag: K, label: string, icon: ActionIcon) {
  const action = document.createElement(tag);
  action.className = 'result-action';
  action.append(actionIcon(icon), label);
  return action;
}
