document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  initSmoothScroll();
  initHeroMotif();
});

// ──────────────────────────────────────────────────────────────────
// Mobile menu
// ──────────────────────────────────────────────────────────────────

function initMobileMenu() {
  const button = document.querySelector('.mobile-menu-button');
  const menu = document.querySelector('.nav-links');
  if (!button || !menu) return;

  button.addEventListener('click', () => {
    button.classList.toggle('active');
    menu.classList.toggle('active');
  });

  menu.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      button.classList.remove('active');
      menu.classList.remove('active');
    });
  });
}

// ──────────────────────────────────────────────────────────────────
// Smooth in-page navigation
// ──────────────────────────────────────────────────────────────────

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const id = link.getAttribute('href');
      if (id.length <= 1) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

// ──────────────────────────────────────────────────────────────────
// Hero motif
//
// On every page load the hero shows one of two drawings, chosen at
// random: a spin-lattice plate or a Bloch sphere. Each has a single
// movement that plays on hover (or tap) and settles on leave. Both are
// generic textbook pictures with illustrative numbers; they do not
// depict a particular algorithm.
// ──────────────────────────────────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg';
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const HERO_MOTIFS = [
  { draw: drawSpinLattice, label: 'An eight-by-eight lattice of up and down spins with a domain wall' },
  { draw: drawBlochSphere, label: 'A Bloch sphere with a qubit state spiralling to the pole' },
];

/**
 * Pick one hero motif at random, draw it and wire hover / tap.
 */
function initHeroMotif() {
  const figure = document.querySelector('.hero-motif');
  const svg = document.getElementById('hero-motif');
  if (!figure || !svg) return;

  const motif = HERO_MOTIFS[Math.floor(Math.random() * HERO_MOTIFS.length)];
  svg.setAttribute('aria-label', motif.label);
  const { play, rewind } = motif.draw(svg);

  figure.addEventListener('mouseenter', play);
  figure.addEventListener('mouseleave', rewind);
  figure.addEventListener('click', play);
}

// ── shared drawing helpers ───────────────────────────────────────

/**
 * Create an SVG element with attributes and append it to a parent.
 *
 * @param {Element} parent  Element the new node is appended to.
 * @param {string} tag      SVG tag name, e.g. "path".
 * @param {Object} attrs    Attribute name → value.
 * @returns {SVGElement}    The created element.
 */
function svgEl(parent, tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}

/**
 * Polyline path data through screen points.
 *
 * @param {number[][]} points  [[x, y], ...] in SVG units.
 * @returns {string}           SVG path data "M… L…".
 */
function polyline(points) {
  return points.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/**
 * Clamp a number to [0, 1].
 *
 * @param {number} u  Any number.
 * @returns {number}  u clamped to [0, 1].
 */
function clamp01(u) {
  return Math.max(0, Math.min(1, u));
}

/**
 * Smooth ease-in-out on [0, 1].
 *
 * @param {number} u  Progress in [0, 1].
 * @returns {number}  Eased progress in [0, 1].
 */
function easeInOut(u) {
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * A scalar tween: animates `value` toward a target and calls `render(value)`
 * on every frame. A new `set()` or `to()` interrupts the running tween.
 */
class Tween {
  /**
   * @param {number} initial            Starting value.
   * @param {function(number)} render   Called with the current value each frame.
   * @param {function(number): number} [ease]  Timing curve on [0, 1].
   */
  constructor(initial, render, ease = easeInOut) {
    this.value = initial;
    this.ease = ease;
    this.target = initial;
    this.render = render;
    this.frame = null;
    render(initial);
  }

  /**
   * Jump to a value without animation.
   *
   * @param {number} value  New value.
   */
  set(value) {
    cancelAnimationFrame(this.frame);
    this.value = value;
    this.target = value;
    this.render(value);
  }

  /**
   * Animate toward `target` over `ms` milliseconds.
   *
   * @param {number} target    Final value.
   * @param {number} ms        Duration; under reduced motion the value jumps.
   * @param {function()} [then]  Called once the target is reached, unless
   *                             another `set()` or `to()` interrupts first.
   */
  to(target, ms, then = () => {}) {
    cancelAnimationFrame(this.frame);
    if (REDUCED_MOTION || ms <= 0) { this.set(target); then(); return; }
    this.target = target;
    const start = this.value, t0 = performance.now();
    const tick = now => {
      const u = Math.min(1, (now - t0) / ms);
      this.value = start + (target - start) * this.ease(u);
      this.render(this.value);
      if (u < 1) this.frame = requestAnimationFrame(tick);
      else then();
    };
    this.frame = requestAnimationFrame(tick);
  }
}

// ── motif 1: spin-lattice plate ──────────────────────────────────

/**
 * Shape of the 8×8 Ising plate. Spins left of the domain wall point up,
 * spins right of it point down. A hover drives the wall to the right by
 * `advances` single-spin flips and heals the stray spins on the way.
 */
const LATTICE = {
  size: 8, cell: 28, origin: 28,
  wallMin: 2, wallMax: 4,  // range of the starting wall column per row
  defects: 3,              // stray spins pointing against their domain
  advances: 20,            // wall flips per hover
  coupling: 4,             // weight factor per up-pointing vertical neighbour
  flipMs: 110,             // time per flip
};

/**
 * Random integer in [lo, hi].
 *
 * @param {number} lo  Smallest value.
 * @param {number} hi  Largest value.
 * @returns {number}   Uniform random integer.
 */
function randomInt(lo, hi) {
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

/**
 * A ragged starting wall: a random walk of the wall column down the rows.
 *
 * @returns {number[]} First down-pointing column for each row.
 */
function randomWalls() {
  const walls = [randomInt(LATTICE.wallMin, LATTICE.wallMax)];
  while (walls.length < LATTICE.size) {
    const step = randomInt(-1, 1);
    walls.push(Math.max(LATTICE.wallMin, Math.min(LATTICE.wallMax, walls.at(-1) + step)));
  }
  return walls;
}

/**
 * Stray spins: random cells in distinct rows, at least two columns from
 * the starting wall so they read as isolated.
 *
 * @param {number[]} walls  Starting wall column per row.
 * @returns {number[][]}    [[row, column, up], ...]; `up` is 1 for a stray
 *                          up-spin in the down domain, 0 otherwise.
 */
function randomDefects(walls) {
  const rows = Array.from({ length: LATTICE.size }, (_, row) => row).sort(() => Math.random() - 0.5);
  return rows.slice(0, LATTICE.defects).map(row => {
    const far = Array.from({ length: LATTICE.size }, (_, col) => col).filter(col => Math.abs(col - walls[row]) >= 2);
    const col = far[randomInt(0, far.length - 1)];
    return [row, col, Number(col >= walls[row])];
  });
}

/**
 * Weight of flipping the first down spin of `row`, as in zero-temperature
 * dynamics in a field: each up-pointing neighbour above or below makes the
 * flip `coupling` times likelier, so the wall stays fairly smooth.
 *
 * @param {number[]} walls  Current wall column per row.
 * @param {number} row      Row whose wall would advance.
 * @returns {number}        Non-negative weight; 0 if the row is full.
 */
function wallFlipWeight(walls, row) {
  const col = walls[row];
  if (col >= LATTICE.size - 1) return 0;  // keep one down spin per row
  const upNeighbours = [row - 1, row + 1].filter(r => r >= 0 && r < LATTICE.size && walls[r] > col).length;
  return Math.pow(LATTICE.coupling, upNeighbours);
}

/**
 * Index drawn with probability proportional to its weight.
 *
 * @param {number[]} weights  Non-negative weights, not all zero.
 * @returns {number}          Drawn index.
 */
function drawWeighted(weights) {
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  return weights.findIndex(w => (r -= w) < 0);
}

/**
 * A random flip sequence for one hover: `advances` wall flips, each chosen
 * by `wallFlipWeight`, with the stray spins healing at random moments in
 * the first half.
 *
 * @param {number[]} walls      Starting wall column per row.
 * @param {number[][]} defects  Stray spins, [[row, column, up], ...].
 * @returns {Object[]}          Events {row} (wall advances) or {defect} (index).
 */
function randomFlips(walls, defects) {
  const current = walls.slice();
  const events = Array.from({ length: LATTICE.advances }, () => {
    const row = drawWeighted(current.map((_, r) => wallFlipWeight(current, r)));
    current[row] += 1;
    return { row };
  });
  defects.forEach((_, defect) => events.splice(randomInt(0, events.length / 2), 0, { defect }));
  return events;
}

/**
 * Lattice after the first `count` events of a flip sequence.
 *
 * @param {number[]} walls     Starting wall column per row.
 * @param {Object[]} events    Flip sequence from `randomFlips`.
 * @param {number} count       Number of events applied.
 * @returns {{walls: number[], healed: Set<number>}}  Wall per row, healed defects.
 */
function latticeAfter(walls, events, count) {
  const state = { walls: walls.slice(), healed: new Set() };
  for (const event of events.slice(0, count)) {
    if ('row' in event) state.walls[event.row] += 1;
    else state.healed.add(event.defect);
  }
  return state;
}

/**
 * Orientation of one spin: up left of its row's wall, unless it is a stray
 * spin that has not healed yet, which keeps its own orientation.
 *
 * @param {number} row          Row index.
 * @param {number} col          Column index.
 * @param {number[][]} defects  Stray spins, [[row, column, up], ...].
 * @param {Object} state        Output of `latticeAfter`.
 * @returns {boolean}           True if the spin points up.
 */
function latticeSpinUp(row, col, defects, state) {
  const defect = defects.findIndex(([r, c]) => r === row && c === col);
  if (defect >= 0 && !state.healed.has(defect)) return defects[defect][2] === 1;
  return col < state.walls[row];
}

/**
 * Draw the lattice plate: a double-ruled frame, 8×8 arrow glyphs and the
 * dashed domain wall, all random per page load. Each hover from rest flips
 * spins in a new random order; leaving plays the same flips backwards.
 *
 * @param {SVGSVGElement} svg  Empty target svg.
 * @returns {{play: function, rewind: function}}  Hover handlers.
 */
function drawSpinLattice(svg) {
  const { size, cell, origin } = LATTICE;
  svg.setAttribute('viewBox', '0 0 280 280');
  svgEl(svg, 'rect', { x: 15, y: 15, width: 250, height: 250, class: 'plate-outer' });
  svgEl(svg, 'rect', { x: 20, y: 20, width: 240, height: 240, class: 'plate-inner' });

  const glyphs = Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => {
    const g = svgEl(svg, 'g', { transform: `translate(${origin + cell * (col + 0.5)} ${origin + cell * (row + 0.5)})` });
    return svgEl(g, 'path', { d: 'M0,8 V-6 M-4,-2.5 L0,-8 L4,-2.5', class: 'lattice-spin' });
  }));
  const wallPath = svgEl(svg, 'path', { class: 'lattice-wall' });

  const walls = randomWalls(), defects = randomDefects(walls);
  let events = randomFlips(walls, defects);
  const render = u => {
    const state = latticeAfter(walls, events, Math.ceil(u * events.length));
    glyphs.forEach((rowGlyphs, row) => rowGlyphs.forEach((glyph, col) => {
      glyph.style.transform = latticeSpinUp(row, col, defects, state) ? 'rotate(0deg)' : 'rotate(180deg)';
    }));
    wallPath.setAttribute('d', polyline(state.walls.flatMap((wall, row) => [
      [origin + cell * wall, origin + cell * row],
      [origin + cell * wall, origin + cell * (row + 1)],
    ])));
  };
  const progress = new Tween(0, render, u => u);
  const runMs = () => LATTICE.flipMs * events.length;
  const play = () => {
    if (progress.value === 0 && progress.target === 0) events = randomFlips(walls, defects);
    progress.to(1, runMs() * (1 - progress.value));
  };
  return { play, rewind: () => progress.to(0, 0.6 * runMs() * progress.value) };
}

// ── motif 2: Bloch sphere ────────────────────────────────────────

/** Orthographic camera for the Bloch sphere (angles in radians). */
const BLOCH_VIEW = { cx: 140, cy: 132, radius: 92, azimuth: -0.6, elevation: 0.3 };

/**
 * Project a point on the unit sphere to the screen.
 *
 * @param {number[]} point  [x, y, z] with x² + y² + z² = 1.
 * @returns {{x: number, y: number, depth: number}}  Screen position; depth ≥ 0 faces the viewer.
 */
function blochProject([x, y, z]) {
  const { cx, cy, radius, azimuth: a, elevation: e } = BLOCH_VIEW;
  const xTurned = x * Math.cos(a) - y * Math.sin(a);
  const yTurned = x * Math.sin(a) + y * Math.cos(a);
  return {
    x: cx + radius * xTurned,
    y: cy - radius * (yTurned * Math.sin(e) + z * Math.cos(e)),
    depth: -yTurned * Math.cos(e) + z * Math.sin(e),
  };
}

/**
 * Split a curve on the sphere into the parts facing the viewer and the
 * parts behind the sphere.
 *
 * @param {number[][]} points  Consecutive points [x, y, z] on the sphere.
 * @returns {{front: string, back: string}}  SVG path data for each side.
 */
function splitByDepth(points) {
  const runs = { front: [], back: [] };
  let side = null, run = [];
  for (const p of points.map(blochProject)) {
    const s = p.depth >= 0 ? 'front' : 'back';
    if (s !== side && run.length) { runs[side].push(polyline(run)); run = [run[run.length - 1]]; }
    side = s;
    run.push([p.x, p.y]);
  }
  if (run.length) runs[side].push(polyline(run));
  return { front: runs.front.join(' '), back: runs.back.join(' ') };
}

/**
 * Uniform random number in [lo, hi).
 *
 * @param {number} lo  Lower bound.
 * @param {number} hi  Upper bound.
 * @returns {number}   Random number.
 */
function randomBetween(lo, hi) {
  return lo + (hi - lo) * Math.random();
}

/**
 * A random spiral shape. Every shape starts at the same equator point, so
 * a replay can switch shapes there without a jump.
 *
 * @returns {{turns: number, rise: number, wobble: number, wobbleFreq: number, wobblePhase: number}}
 *   Turns around the axis, exponent of the climb (smaller rises faster
 *   early), and a latitude wobble: amplitude (rad), cycles and phase.
 */
function randomSpiral() {
  return {
    turns: randomBetween(2.75, 3.75),
    rise: randomBetween(0.7, 0.95),
    wobble: randomBetween(0.03, 0.09),
    wobbleFreq: randomBetween(1.5, 3.5),
    wobblePhase: randomBetween(0, 2 * Math.PI),
  };
}

/**
 * Point on the precession spiral from the equator to |0⟩.
 *
 * @param {number} u      Progress in [0, 1].
 * @param {Object} shape  Output of `randomSpiral`.
 * @returns {number[]}    [x, y, z] on the unit sphere.
 */
function spiralPoint(u, shape) {
  const wobble = shape.wobble * Math.sin(Math.PI * u) * Math.sin(2 * Math.PI * shape.wobbleFreq * u + shape.wobblePhase);
  const theta = (Math.PI / 2) * (1 - Math.pow(u, shape.rise)) + 0.07 * u + wobble;  // polar angle, π/2 → 0.07
  const phi = 0.4 + 2 * Math.PI * shape.turns * u;                                   // azimuth
  return [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
}

/**
 * Great circle on the unit sphere, sampled.
 *
 * @param {function(number): number[]} at  Angle t ↦ point [x, y, z].
 * @returns {number[][]}                    181 points for t ∈ [0, 2π].
 */
function greatCircle(at) {
  return Array.from({ length: 181 }, (_, k) => at(2 * Math.PI * k / 180));
}

/**
 * Draw the Bloch sphere: outline, equator and one meridian (dashed where
 * hidden), the z axis with |0⟩ and |1⟩, and the state's spiral trace. Hover
 * replays the spiral from the equator.
 *
 * @param {SVGSVGElement} svg  Empty target svg.
 * @returns {{play: function, rewind: function}}  Hover handlers.
 */
function drawBlochSphere(svg) {
  const { cx, cy, radius } = BLOCH_VIEW;
  svg.setAttribute('viewBox', '0 0 280 260');
  svgEl(svg, 'circle', { cx, cy, r: radius, class: 'bloch-outline' });
  for (const circle of [greatCircle(t => [Math.cos(t), Math.sin(t), 0]), greatCircle(t => [Math.sin(t), 0, Math.cos(t)])]) {
    const { front, back } = splitByDepth(circle);
    svgEl(svg, 'path', { d: back, class: 'bloch-back' });
    svgEl(svg, 'path', { d: front, class: 'bloch-front' });
  }
  const north = blochProject([0, 0, 1]), south = blochProject([0, 0, -1]);
  svgEl(svg, 'line', { x1: south.x, y1: south.y, x2: north.x, y2: north.y, class: 'bloch-axis' });
  svgEl(svg, 'text', { x: north.x, y: north.y - 10, class: 'bloch-label', 'text-anchor': 'middle' }).textContent = '|0⟩';
  svgEl(svg, 'text', { x: south.x, y: south.y + 20, class: 'bloch-label', 'text-anchor': 'middle' }).textContent = '|1⟩';

  const traceBack = svgEl(svg, 'path', { class: 'bloch-trace-back' });
  const traceFront = svgEl(svg, 'path', { class: 'bloch-trace' });
  const vector = svgEl(svg, 'line', { x1: cx, y1: cy, class: 'bloch-vector' });
  const halo = svgEl(svg, 'circle', { r: 7, class: 'bloch-halo' });
  const tip = svgEl(svg, 'circle', { r: 3.2, class: 'bloch-tip' });
  svgEl(svg, 'circle', { cx, cy, r: 2, class: 'bloch-center' });

  let shape = randomSpiral();
  const render = u => {
    const samples = Math.max(2, Math.round(u * 400));
    const trace = Array.from({ length: samples }, (_, k) => spiralPoint(u * k / (samples - 1), shape));
    const { front, back } = splitByDepth(trace);
    traceFront.setAttribute('d', front);
    traceBack.setAttribute('d', back);
    const p = blochProject(spiralPoint(u, shape));
    vector.setAttribute('x2', p.x);
    vector.setAttribute('y2', p.y);
    for (const c of [halo, tip]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); }
  };
  const replay = new Tween(1, render);
  return { play: () => replaySpiral(replay, () => { shape = randomSpiral(); }), rewind: () => {} };
}

const SPIRAL_MS = 3400;        // climb from the equator to |0⟩
const SPIRAL_REWIND_MS = 600;  // fast spin back down before a replay

/**
 * Replay the spiral without jumps: spin quickly back down to the equator,
 * then climb to |0⟩ again. Only starts from rest at |0⟩; a replay already
 * under way runs to the end, so hovering in and out never interrupts it.
 *
 * @param {Tween} replay         Spiral progress u in [0, 1]; 1 is rest at |0⟩.
 * @param {function()} reshape   Called at the equator to pick the next shape.
 */
function replaySpiral(replay, reshape) {
  const atRest = replay.value === 1 && replay.target === 1;
  if (!atRest) return;
  replay.to(0, SPIRAL_REWIND_MS, () => { reshape(); replay.to(1, SPIRAL_MS); });
}
