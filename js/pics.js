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

// HTML for one picture spec: { photo } | { svg } | { e, scale, sx, sy, n }
export function picHtml(spec) {
  if (!spec) return '<div class="nopic">?</div>';
  if (spec.photo) return `<img class="photo" src="${spec.photo}" alt="" draggable="false">`;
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
