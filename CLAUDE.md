# CLAUDE.md — timbode.github.io

Tim Bode's personal website. Vanilla HTML / CSS / JS, deployed via GitHub Pages. Tim is a
quantum-optimization researcher at FZ Jülich (PGI-12) and the prospective founder of
**Quicopt** (https://quicopt.com), a quantum-inspired optimization spin-off out of the
institute. The site presents him as founder + group leader first, working physicist
second.

## Workflow

- **Files:** `index.html`, `style.css`, `script.js`. No build step, no framework.
- **Local preview:** `python3 -m http.server 8765`, then http://localhost:8765. The server
  occasionally dies between sessions — restart it. Don't sleep waiting for it.
- **Deploy:** `git push origin main`. GitHub Pages serves directly from the repo.
- **Sandbox:** `/sandbox/` holds prototype variants from `frontend-design` agent runs.
  Not deployed to production but reachable locally for comparison.

## Design system

The aesthetic is **"monograph / scholar-builder"**: off-white paper, single ink-blue accent,
Newsreader serif body, Inter for UI, JetBrains Mono for status / dates / §-numbers, Caveat
(handwriting) for the status block key labels. The page should read like a chapter book, not
a CV or a startup landing page. Light theme only.

Design tokens live as CSS custom properties at `:root` in `style.css`. Don't introduce new
colors or fonts without a good reason — coherence is part of the identity.

### Section heads (centered italic)

```html
<header class="section-head">
  <h2>Talks</h2>
</header>
```

Just an italic Newsreader title at 42 px, centered. **§1 Quicopt is the exception** — its
`h2` contains an `<img>` of the Quicopt logo (`.quicopt-headline`), not text. Do not put the
logo in a side column.

We used to prefix each head with a mono Roman numeral (`<span class="section-num">§ III</span>`,
I–V). Tim had these removed — they read as "AI sloppy" — so there are no section numbers.
Don't reintroduce them.

### Section dividers

Short centered hairline rules: `<hr class="divider" aria-hidden="true">`. Inserted between
hero/Quicopt, Quicopt/Research, Research/Talks, Talks/Open Source, Open Source/Awards.
**Not** between Awards/Contact — the `.supervision-note` acts as the divider there.
**Not** after Contact.

### Open Source section

Sits between Talks and Awards: three cards (`.oss-cards`) for MFAOA.jl, QAOA.jl and
KadanoffBaym.jl, newest first. Logos are copied from each package's `docs/src/assets/`
into `images/` (the MFAOA SVG has its built-in "MFAOA.jl" wordmark cut out, since the card
prints the name). Card text paraphrases each package's README; spell out acronyms on first
use, e.g. "Mean-Field Approximate Optimization Algorithm (MFAOA)".

We tried ornamental fleuron-and-diamond glyphs (Variant B prototype) and Tim found them too
subtle to register; we explicitly walked back to hairlines. Don't reintroduce ornaments.

### Drop-caps

Used in `.bio` (hero) and `.section-lede` (§1, §2). Implemented as
`<span class="dropcap">X</span>` at the start of the paragraph, with `position: relative;
padding-left: 3.5em` on the parent. The `.dropcap` itself is `position: absolute;
width: 0.9em; text-align: right`, so glyphs of varying widths (M, Q, P) all anchor their
**right edge** at the same x-coordinate — gap to body text stays constant regardless of
letter.

**Do not use `::first-letter`.** We tried that; the float-based wrap meant line 4 onwards
broke block alignment, and Tim hated it. If you add a new dropcap, follow the span pattern.

The dropcaps are **solid `--ink`**. We tried giving them the hero-name gradient (see below)
via `background-clip: text` and it does not work here: the dropcap's tight `line-height: 0.85`
clips the gradient paint-box, lopping the top off the tall glyph. Leave them solid — the hero
name is meant to be the *single* gradient accent on the page anyway.

### Hero name gradient (`.hero-name`)

"Tim Bode" runs a left-to-right gradient via `background-clip: text` — deep `--ink` (#1a2f5c)
easing to a brighter azure (#4d86d6). It's the **one** gradient on the page; keep it that way.
Tim asked for something like daily.dev's headline gradient but subtler and in-family (blue,
not pink). A first attempt with near-black→ink endpoints was invisible — the two colors were
too close in value — so the endpoints need real lightness contrast to read. `-webkit-text-fill-color:
transparent` + a `color` fallback for browsers without `background-clip: text`.

### Hero motif (`#hero-motif`)

Each page load picks one of two drawings at random (50/50), drawn by `initHeroMotif` in
`script.js`:

- **Spin-lattice plate:** 8×8 up/down arrows in a double-ruled frame, domain wall dashed in
  `--warm`. The ragged wall and three stray spins are random per page load. Hover: 20 single
  flips advance the wall in a new random order each time (neighbour-weighted, so the wall stays
  smooth) and the strays heal along the way; leaving plays the same flips backwards. Flips run
  at an even pace (no ease-in), so the first one starts at once.
- **Bloch sphere:** wireframe sphere with |0⟩/|1⟩, a spiral trace from the equator to the
  pole, state vector in `--warm`. Hover from rest: the vector spins quickly back down to the
  equator, then climbs a new random spiral (turns, rise and a slight latitude wobble vary; the
  equator start point is fixed so the switch is seamless). A replay always runs to the end.

Style: thin ink lines, serif-italic maths labels, and exactly one moving part per motif, in
`--warm`. Both are **generic textbook pictures with made-up numbers, NOT representative of
Tim's algorithms or Quicopt's IP.** Do not caption or describe them in a way that ties them
to Tim's published work, MaOA, or Quicopt — Tim explicitly corrected an earlier draft that
did so for the previous motif.

History: the hero used to show a mean-field iteration on a 14-node random graph. Tim
dropped it in Nov 2026 because dotted network graphics are a cliché (a colleague's site has
almost the same). Two rounds of mock-ups in `sandbox/hero-motifs*.html` tried factor graphs,
energy-level spectra, spin dials, Boltzmann landscapes, bitstring bars, bifurcation trees and a
notebook trace; he picked the lattice and the Bloch sphere. Don't reintroduce node-and-edge
networks.

### Status block (hero)

A `<dl class="status-block">` with `<div class="status-row">` wrappers grouping `<dt>`/`<dd>`
pairs. Styled as a **graph-paper card**: ink-blue grid background (`background-image` with two
`linear-gradient` layers at 24 px pitch), subtle box shadow, a faint vertical margin line
via `::before`. Keys (`dt`) use Caveat cursive at 19 px; values (`dd`) use JetBrains Mono at
15 px. Both share `line-height: 24px` and `align-items: baseline` so text sits on the grid
lines. `padding-top: 8px` on the card calibrates the first baseline to land on a grid line.

On mobile the rows allow wrapping (`flex-wrap: wrap`) and fonts scale down slightly. **Do not
revert this to a `<pre>` block** with manually aligned spaces; long values overflowed every
phone width and the dl/dt/dd structure is the fix.

### Footer Hamiltonian

Renders the problem Hamiltonian *H*<sub>*Z*</sub> = − Σ<sub>*i*<*j*</sub> *J*<sub>*ij*</sub>
*Z*<sub>*i*</sub>*Z*<sub>*j*</sub> − Σ<sub>*i*</sub> *h*<sub>*i*</sub> *Z*<sub>*i*</sub> on
the left in serif italic, copyright on the right in mono. Notation comes from Tim's
*Phys. Rev. A* 111, 032411 (arXiv:2411.07646): **capital Z** as the Pauli operator, not
σ<sup>z</sup>.

## Content rules

### Quicopt verticals (§1)

The lede says Quicopt targets problems that **established solvers** handle poorly (not
"classical solvers" — Tim changed this deliberately). The verticals are no longer enumerated
inline in the lede; they live on quicopt.com. Source of truth:
`~/Documents/projects/websites/quicopt_website/composables/useI18n.ts`. Current verticals:

- multi-supplier BOM sourcing (electronics)
- AC optimal power flow (power systems)
- blending and pooling (process & metals)
- native higher-order binary optimization (QUBO / PUBO / HUBO)

Differentiator: **runs on standard hardware, no QPU required.** If you update copy on
either site, check the other first.

### Status block content

Current values:
- **now** — *scaling Quicopt toward spin-off*
- **research** — *quantum and quantum-inspired optimization* (no "algorithms" at the end)
- **open to** — *pilot projects with industry*

Tim's **founding team is settled** — do not put "founding-team conversations" or similar in
the `open to` line. Tim has explicitly rejected boastful counts (e.g. "3 papers in pipeline
(2026)"); keep status lines factual and modest.

### Research lede (§2)

Tim publishes across non-equilibrium field theory, mean-field optimization, beyond-mean-field
corrections, with sidelines into stochastic processes (*J. Phys. A*) and experimental photon
condensation (*Science*). First-, last-, and sole-author contributions exist in his record.

**Tim's birth name was Lappe.** Pre-2022 papers carry that byline. When bolding "self" in
the publication list, **both Bode and Lappe must be bolded**.

### Supervision note

Sits between §4 Awards and §5 Contact, deliberately as an aside (not a §-numbered section).
Tim is not currently taking thesis students because Quicopt is ramping toward spin-off.
Tone: courteous, honest, leaves a door cracked. Do not promote it back into a numbered
section.

## How to be careful

### Don't extrapolate paper contents

Twice during the rework, copy I generated described Tim's papers based on titles alone, and
both times Tim had to correct it:

- I captioned the *Phys. Rev. A* 111 figure as "fidelity vs. schedule depth" — it actually
  shows an easy and a hard spin-glass instance side by side.
- I claimed the mean-field iteration in `script.js` is in Tim's *PRX Quantum* MaOA paper —
  it isn't.

If you need to describe the *content* of a Tim paper (figure, equation, method, claim),
either fetch the paper (`https://arxiv.org/html/<id>` via WebFetch) and quote what's
actually there, or stay deliberately generic and let Tim fill in specifics. **Never infer
from a paper's title what the paper contains.**

### Multi-line replace_all eats indentation

Several times, bulk edits have eaten the leading 4 spaces of `<section>` tags inside
`<main>`. After any wide-net edit, sanity-check with:

```bash
grep -nE '^<section|^    <section' index.html
```

All sections inside `<main>` should match the second pattern.

### Stale id selectors after renames

When renaming an SVG/element id, search the CSS for the old id (mobile rules in particular
hide in the `@media` block). We shipped a dead `#spin-grid` mobile rule once after renaming
the hero SVG to `#opt-graph` (since renamed again to `#hero-motif`).

## Memory

Project-specific memory lives outside the repo at:
`~/.claude/projects/-Users-t-bode-Documents-projects-websites-timbode-github-io/memory/`.

Currently:

- `feedback_no_extrapolation_about_user_work.md` — the don't-infer-paper-contents rule.
- `user_birth_name.md` — Bode / Lappe equivalence.

When you learn a durable preference or rule from Tim, add it to both `MEMORY.md` (the index)
and to this file if it shapes how the site is maintained.
