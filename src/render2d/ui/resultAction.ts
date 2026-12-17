import './resultActions.css';

const paths = {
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

// Use the same ink and stroke on both buttons and real links. Only the label is spoken.
export function resultAction<K extends 'button' | 'a'>(tag: K, label: string, icon: keyof typeof paths) {
  const action = document.createElement(tag);
  action.className = 'result-action';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[icon]);
  svg.append(path);
  action.append(svg, label);
  return action;
}
