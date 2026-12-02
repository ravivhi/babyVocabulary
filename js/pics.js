// Drawing pictures: Noto emoji images (img/emoji/), a few hand-drawn SVGs, or a clinician's photo.

// File name of an emoji picture in img/emoji/ (Noto naming: code points in hex joined by "_", no FE0F).
export function emojiFile(e) {
  return [...e].map(c => c.codePointAt(0)).filter(c => c !== 0xfe0f).map(c => c.toString(16)).join('_') + '.png';
}

export const emojiUrl = e => 'img/emoji/' + emojiFile(e);

const SVGS = {
  table: `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y="0" width="100" height="13" rx="3" fill="#a0673a"/>
      <rect x="0" y="9" width="100" height="5" fill="#7c4a24"/>
      <rect x="7" y="13" width="9" height="87" rx="2" fill="#8a5630"/>
      <rect x="84" y="13" width="9" height="87" rx="2" fill="#8a5630"/></svg>`,
  cupFull: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M25 12 L75 12 L68 92 L32 92 Z" fill="#4aa8ff"/>
      <path d="M25 12 L75 12 L68 92 L32 92 Z" fill="none" stroke="#5a6b7d" stroke-width="4" stroke-linejoin="round"/></svg>`,
  cupEmpty: `<svg viewBox="0 0 100 100" aria-hidden="true">
      <path d="M25 12 L75 12 L68 92 L32 92 Z" fill="#eef6ff" stroke="#5a6b7d" stroke-width="4" stroke-linejoin="round"/></svg>`,
};

// Drawings for contrast words, k = size (1 = full). Every drawing of a kind uses the same scale and
// stands on the same ground line, so the two pictures of a question differ only in what is asked.
const DRAW = {
  tree(k) {
    const top = 96 - 86 * k, ry = 8 + 18 * k, rx = 16 + 5 * k, cy = top + ry;
    return `<rect x="46" y="${cy}" width="8" height="${96 - cy}" rx="2" fill="#8a5630"/>
      <ellipse cx="50" cy="${cy}" rx="${rx}" ry="${ry}" fill="#3f9b4a"/>
      <ellipse cx="${50 - rx * 0.35}" cy="${cy - ry * 0.3}" rx="${rx * 0.35}" ry="${ry * 0.35}" fill="#56b562"/>`;
  },
  pole(k) {
    const top = 96 - 86 * k;
    return `<rect x="38" y="${top}" width="24" height="6" rx="2" fill="#7d8a99"/>
      <rect x="42" y="${top + 6}" width="16" height="${84 - (top + 6) + 6}" fill="#b9c4d0"/>
      <rect x="47" y="${top + 6}" width="3" height="${84 - (top + 6) + 6}" fill="#dfe6ee"/>
      <rect x="38" y="90" width="24" height="6" rx="2" fill="#7d8a99"/>`;
  },
  snake(k) {
    const x0 = 8, len = 76 * k, y = 58;
    let d = `M${x0} ${y}`;
    for (let x = x0; x < x0 + len; x += 2) d += ` L${x + 2} ${(y + 4 * Math.sin((x + 2 - x0) / 5)).toFixed(1)}`;
    const hx = x0 + len + 5, hy = y + 4 * Math.sin(len / 5);
    return `<path d="${d}" fill="none" stroke="#4e9f3d" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${hx + 5} ${hy} l6 -2 m-6 2 l6 2" stroke="#d63a3a" stroke-width="1.5" fill="none"/>
      <ellipse cx="${hx}" cy="${hy}" rx="7" ry="6" fill="#4e9f3d"/><circle cx="${hx + 2}" cy="${hy - 2}" r="1.6" fill="#1d2a1a"/>`;
  },
  string(k) {
    const x0 = 8, x1 = 8 + 84 * k, y = 55;
    return `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#d64545" stroke-width="4" stroke-linecap="round"/>
      <circle cx="${x0}" cy="${y}" r="3.5" fill="#a52f2f"/><circle cx="${x1}" cy="${y}" r="3.5" fill="#a52f2f"/>`;
  },
  basket(k) {
    const fruit = k ? [[30, 50, '#e04848'], [44, 46, '#f39a2b'], [58, 46, '#e04848'], [71, 50, '#8cc63f'],
      [37, 36, '#8cc63f'], [51, 33, '#e04848'], [64, 37, '#f39a2b'], [44, 24, '#f39a2b'], [58, 24, '#8cc63f']]
      .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="8" fill="${c}"/>`).join('') : '';
    return `<ellipse cx="50" cy="56" rx="34" ry="6" fill="#6b4220"/>${fruit}
      <path d="M16 56 L84 56 L74 92 L26 92 Z" fill="#c8894a" stroke="#8a5630" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M20 68 L80 68 M23 80 L77 80" stroke="#8a5630" stroke-width="2"/>`;
  },
};
const drawSvg = (name, k) => `<svg viewBox="0 0 100 100" aria-hidden="true">${['tree', 'pole'].includes(name)
  ? '<rect x="0" y="96" width="100" height="4" fill="#cdb48f"/>' : ''}${DRAW[name](k)}</svg>`;

// HTML for one picture spec: { photo } | { img } | { draw, k } | { svg } | { e, scale, sx, sy, n } | { ex }
export function picHtml(spec) {
  if (!spec) return '<div class="nopic">?</div>';
  if (spec.ex) return picHtml(spec.ex[0].pic);   // a contrast word: its first example
  if (spec.photo) return `<img class="photo" src="${spec.photo}" alt="" draggable="false">`;
  if (spec.img) return `<img class="pict" src="img/${spec.img}" alt="" draggable="false">`;
  if (spec.draw) return `<div class="svgpic drawpic">${drawSvg(spec.draw, spec.k)}</div>`;
  if (spec.svg) return `<div class="svgpic svg-${spec.svg}">${SVGS[spec.svg]}</div>`;
  if (spec.n) {
    const one = `<img src="${emojiUrl(spec.e)}" alt="" draggable="false">`;
    return `<div class="many n${spec.n}">${one.repeat(spec.n)}</div>`;
  }
  const sx = spec.sx || spec.scale || 1, sy = spec.sy || spec.scale || 1;
  const tf = sx !== 1 || sy !== 1 ? ` style="transform:scale(${sx},${sy})"` : '';
  return `<img class="emo" src="${emojiUrl(spec.e)}" alt="" draggable="false"${tf}>`;
}

export const svgMarkup = name => SVGS[name];
