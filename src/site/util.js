// Small shared helpers used across the site modules.

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

// One sizing helper for every canvas: match CSS size, scale for the screen's pixel density
function fitCanvas(canvas, ctx, w, h) {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Full-viewport overlay canvas, sized now and whenever the viewport changes
function overlayCanvas(className) {
  const canvas = document.createElement('canvas');
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  // The page's width without the scrollbar, which is what the canvas is shown at. Sizing to the
  // window instead would squeeze every line toward the left when a scrollbar is showing.
  const root = document.documentElement;
  const size = () => fitCanvas(canvas, ctx, root.clientWidth, root.clientHeight);
  size();
  window.addEventListener('resize', size);
  new ResizeObserver(size).observe(root); // a scrollbar can appear without the window resizing
  return { canvas, ctx };
}

// One box per line of an element's words. Measured from the text itself, so a link that is shaking
// as an inline-block still ends where its words do. Boxes that share a line (an element and the
// text inside it) merge into one, so nothing is counted twice.
function textLines(el) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const lines = [];
  for (const r of range.getClientRects()) {
    if (r.width < 2) continue;
    const line = lines.find(l => Math.abs(l.bottom - r.bottom) < 3);
    if (line) {
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
      line.bottom = Math.max(line.bottom, r.bottom);
      line.top = Math.min(line.top, r.top);
    } else lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  }
  return lines;
}

module.exports = { clamp, rand, reduceMotion, finePointer, overlayCanvas, textLines };
