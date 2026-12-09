// The wiring behind the walls. A plain schematic from the power switch to every link it feeds,
// built from the page's real layout. Hidden while the lights are on; it shows in the dark.

const SVG = 'http://www.w3.org/2000/svg';
const MS_PER_PX = 0.55; // the same speed as the power-on surge, so the line and the arcs agree

const svg = document.createElementNS(SVG, 'svg');
svg.classList.add('wiring');
svg.setAttribute('aria-hidden', 'true');
document.body.appendChild(svg);

const targets = () => [...document.querySelectorAll('.links a, .project h3 a')];
const branches = new Map(); // link element -> its branch path

function el(name, attrs) {
  const node = document.createElementNS(SVG, name);
  Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
  svg.appendChild(node);
  return node;
}

// Each piece draws on after the current would reach it, at the surge's speed
const timing = (node, startY, length) =>
  node.setAttribute('style', `--delay:${Math.round(startY * MS_PER_PX)}ms;--dur:${Math.round(length * MS_PER_PX)}ms`);

function draw() {
  svg.replaceChildren();
  branches.clear();
  const page = rect => ({
    left: rect.left + scrollX,
    right: rect.right + scrollX,
    top: rect.top + scrollY,
    bottom: rect.bottom + scrollY
  });
  const doc = document.documentElement;
  svg.setAttribute('width', doc.scrollWidth);
  svg.setAttribute('height', doc.scrollHeight);

  const power = page(document.getElementById('power').getBoundingClientRect());
  const wireMain = page(document.querySelector('.wire-main').getBoundingClientRect());
  const intro = page(document.querySelector('.intro').getBoundingClientRect());
  const blurb = page(document.querySelector('.project p').getBoundingClientRect());

  // The trunk runs down the gutter between the wide column and the narrow one.
  // In one column there is no gutter, so it runs down the margin.
  const oneColumn = blurb.left <= intro.left + 1;
  const trunkX = Math.round(oneColumn ? intro.left / 2 : (intro.right + blurb.left) / 2) + 0.5;
  const originY = power.bottom;
  const riseY = Math.round((power.bottom + wireMain.top) / 2) + 0.5;
  const powerX = Math.round((power.left + power.right) / 2) + 0.5;

  // A branch to each link, at its underline, from whichever side faces the trunk.
  // A branch that would cut through another link is left out.
  const lines = a => {
    const range = document.createRange(); // the words' own line boxes, steady while a link shakes
    range.selectNodeContents(a);
    return [...range.getClientRects()].filter(r => r.width >= 2).map(page);
  };
  const links = targets().map(a => ({ a, rects: lines(a) }));
  const boxes = links.flatMap(l => l.rects);
  const runs = [];
  for (const { a, rects } of links) {
    const last = rects[rects.length - 1];
    if (!last) continue;
    const y = Math.round(last.bottom) - 1.5;
    const gap = last.left > trunkX ? last.left - trunkX : trunkX - last.right;
    const pad = Math.min(10, gap / 2);
    const end = last.left > trunkX ? last.left - pad : last.right + pad;
    const [x0, x1] = [Math.min(trunkX, end), Math.max(trunkX, end)];
    if (x1 - x0 < 3 || (last.left <= trunkX && last.right >= trunkX)) continue;
    const blocked = boxes.some(b => !rects.includes(b) && b.top < y && b.bottom > y && b.left < x1 && b.right > x0);
    if (!blocked) runs.push({ a, y, end });
  }
  if (!runs.length) return;

  const bottomY = Math.max(...runs.map(r => r.y)) + 56;
  const mainLength = riseY - originY + Math.abs(trunkX - powerX) + (bottomY - riseY);
  const main = el('path', { d: `M${powerX} ${originY}V${riseY}H${trunkX}V${bottomY}`, pathLength: 1 });
  timing(main, 0, mainLength);

  const along = y => riseY - originY + Math.abs(trunkX - powerX) + (y - riseY); // distance down the line
  for (const { a, y, end } of runs) {
    const path = el('path', { d: `M${trunkX} ${y}H${end}`, pathLength: 1, class: 'branch' });
    timing(path, along(y), Math.abs(end - trunkX));
    timing(el('circle', { cx: trunkX, cy: y, r: 2.5, class: 'joint' }), along(y), 0);
    timing(el('circle', { cx: end, cy: y, r: 3, class: 'terminal' }), along(y) + Math.abs(end - trunkX), 0);
    branches.set(a, path);
  }
  light();

  // It all goes to ground
  const ground = el('path', {
    d: [0, 1, 2].map(i => `M${trunkX - 10 + i * 3.5} ${bottomY + i * 4}H${trunkX + 10 - i * 3.5}`).join(''),
    class: 'ground'
  });
  timing(ground, mainLength, 0);
}

// Redraw whenever the layout moves: resize, fonts, the late-loading track card
let queued = false;
const redraw = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    draw();
  });
};
new ResizeObserver(redraw).observe(document.body);
document.fonts.ready.then(redraw);

// The branch feeding whatever you are pointing at carries current
let live = null; // the link whose branch is lit; survives redraws
const light = () => branches.forEach((path, a) => path.classList.toggle('live', a === live));
function setLive(target) {
  const project = target.closest && target.closest('.project');
  const a = project ? project.querySelector('h3 a') : (target.closest && target.closest('.links a')) || null;
  if (a === live) return;
  live = a;
  light();
}
document.addEventListener('pointerover', e => setLive(e.target));
document.addEventListener('focusin', e => setLive(e.target));
