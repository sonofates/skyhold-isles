// Keep a single, accessible text run. Measure the localised lettering before bending it
// along the centre of the cloth. The path stays shallow on shorter island names.
let serial = 0;
const ns = 'http://www.w3.org/2000/svg';

export function letterRibbon(label: HTMLElement): void {
  const words = label.textContent || '';
  label.textContent = words;
  const width = label.offsetWidth;
  const font = parseFloat(getComputedStyle(label).fontSize);
  if (!width || !font || !words) return;
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  const text = document.createElementNS(ns, 'text');
  const run = document.createElementNS(ns, 'textPath');
  const sag = Math.min(font * 0.39, width * 0.045);
  const top = font * 0.84 - sag * 0.57;
  // Extra path at both ends avoids clipping the first and last glyph after font rounding.
  path.id = 'cloth-' + (++serial);
  path.setAttribute('d', 'M -3 ' + top + ' Q ' + width / 2 + ' ' + (top + sag * 2) + ' ' + (width + 3) + ' ' + top);
  path.setAttribute('fill', 'none');
  run.setAttribute('href', '#' + path.id);
  run.setAttribute('startOffset', '50%');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('fill', 'currentColor');
  text.setAttribute('stroke', '#5c210f');
  text.setAttribute('stroke-width', '0.105em');
  text.setAttribute('stroke-linejoin', 'round');
  text.setAttribute('paint-order', 'stroke');
  text.style.textShadow = '0 .065em .05em #641909';
  run.textContent = words;
  text.append(run);
  svg.style.cssText = 'display:block;overflow:visible;width:' + width + 'px;height:' + font + 'px';
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(font));
  svg.append(path, text);
  label.replaceChildren(svg);
}
