/**
 * Draws the home page's share card, site/public/og.png. Not part of the build: the picture stays as
 * it is until someone runs `npm run card`, for example after changing the headline here.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { box, fonts, logo } from './og.ts';

const HEADLINE = ['Would you', 'catch an', 'AI hacker?'];
const LINE = ['Replay a real attack', 'and find out.'];
/** The attacks on the card, and where they sit. The beam has just passed the first. */
const SHOWN = [
  ['81 servers', 'US government', -0.66, 0.13],
  ['10,000 targets', 'Japan', -0.1, -0.6],
  ['130 targets', 'Defence suppliers', 0, 0.52],
] as const;

/** What the beam reveals: real times and file names from JPCERT/CC's evidence list. */
const replay = JSON.parse(readFileSync(new URL('../data/replays/five-hours-japan.json', import.meta.url), 'utf8'));
const words: string[] = replay.evidence.items.map((e: { label: string; what: string }) => `${e.label} ${e.what.split(',')[0]}`);

const TAU = Math.PI * 2, cx = 905, cy = 322, R = 350, beam = 3.62;
const at = (angle: number, r = R) => `${(cx + Math.cos(angle) * r).toFixed(1)} ${(cy + Math.sin(angle) * r).toFixed(1)}`;
const blips = SHOWN.map(([figure, name, x, y], i) => ({ figure, name, x: cx + x * R, y: cy + y * R, hit: i === 0 }));

// The beam's tail fades over a little more than a third of a turn. SVG has no conic gradient, so it is a fan of thin slices.
const STEPS = 140, SPAN = TAU * 0.38;
const tail = Array.from({ length: STEPS }, (_, i) => {
  const near = 1 - i / STEPS, from = beam - (i / STEPS) * SPAN;
  return `<path d="M${cx} ${cy}L${at(from)}A${R} ${R} 0 0 0 ${at(from - SPAN / STEPS)}Z" fill="#c6f432" opacity="${(0.38 * near ** 2).toFixed(4)}"/>`;
}).join('');
const rings = [1 / 3, 2 / 3, 1].map((k) => `<circle cx="${cx}" cy="${cy}" r="${R * k}" fill="none" stroke="#a9bed6" stroke-opacity=".3" stroke-width="2"/>`).join('');
const line = `<path d="M${cx} ${cy}L${at(beam)}" stroke="#c6f432" stroke-width="5" stroke-linecap="round"`;
const dots = blips.map(({ x, y, hit }) => `<circle cx="${x}" cy="${y}" r="${hit ? 62 : 34}" fill="url(#hot)"/><circle cx="${x}" cy="${y}" r="${hit ? 12 : 9}" fill="#ff4d4f"/>`
  + `<circle cx="${x}" cy="${y}" r="${hit ? 25 : 19}" fill="none" stroke="#ff4d4f" stroke-width="3" opacity="${hit ? 1 : 0.5}"/>${hit ? `<circle cx="${x}" cy="${y}" r="42" fill="none" stroke="#ff4d4f" stroke-width="2" opacity=".35"/>` : ''}`).join('');
const art = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><filter id="glow" filterUnits="userSpaceOnUse" x="500" y="80" width="480" height="320"><feGaussianBlur stdDeviation="11"/></filter>`
  + '<radialGradient id="hot"><stop offset="0" stop-color="#ff3b3d" stop-opacity=".6"/><stop offset="1" stop-color="#ff3b3d" stop-opacity="0"/></radialGradient>'
  + '<pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#fff" stroke-opacity=".045"/></pattern><linearGradient id="fade"><stop offset=".15" stop-color="#0a0e16"/><stop offset=".6" stop-color="#0a0e16" stop-opacity="0"/></linearGradient></defs>'
  + `<rect width="1200" height="630" fill="url(#grid)"/><rect width="1200" height="630" fill="url(#fade)"/><g shape-rendering="crispEdges">${tail}</g>${rings}${line} filter="url(#glow)"/>${line}/>${dots}</svg>`;

// As on the site, characters show only inside the scope and clear of the labels, brightest just behind the beam.
const CELL_W = 11.5, CELL_H = 28, glyphs: object[] = [];
for (let row = 0, k = 0; row * CELL_H < 630; row++) {
  let text = `${words[(row * 7 + 3) % words.length]!.slice((row * 5) % 9)}   `;
  while (text.length < 100) text += `${words[k++ % words.length]}   `;
  for (let col = 0; col < 100; col++) {
    const x = 540 + col * CELL_W, y = row * CELL_H + 8;
    if (x > 1200 || text[col] === ' ' || Math.hypot(x - cx, y - cy) > R - 10) continue;
    if (blips.some((b) => x > b.x - 34 && x < b.x + 300 && Math.abs(y - b.y) < 46)) continue;
    const behind = (beam - Math.atan2(y - cy, x - cx) + TAU * 2) % TAU;
    glyphs.push(box({ position: 'absolute', left: x, top: y - 11, fontFamily: 'jetbrains-mono', fontWeight: 700, fontSize: 17, lineHeight: 1.3, color: `rgba(214,230,200,${(0.07 + 0.75 * Math.exp(-behind * 1.5)).toFixed(3)})` }, text[col]));
  }
}
const labels = blips.map(({ figure, name, x, y, hit }) => box({ position: 'absolute', left: x + (hit ? 54 : 38), top: y - 35, flexDirection: 'column', fontFamily: 'jetbrains-mono' }, [
  box({ fontSize: 30, fontWeight: 700, lineHeight: 1.25 }, figure), box({ fontSize: 23, fontWeight: 500, lineHeight: 1.3, color: '#a9b3c4' }, name),
]));
const tree = box({ position: 'relative', width: 1200, height: 630, background: '#0a0e16', color: '#f2f5fa', fontFamily: 'space-grotesk' }, [
  { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(art).toString('base64')}`, width: 1200, height: 630, style: { position: 'absolute', left: 0, top: 0 } } },
  ...glyphs, ...labels,
  { type: 'img', props: { src: logo, width: 279, height: 76, style: { position: 'absolute', left: 60, top: 52 } } },
  box({ position: 'absolute', left: 60, top: 196, flexDirection: 'column', fontSize: 84, fontWeight: 700, lineHeight: 1.06, letterSpacing: '-0.035em' }, HEADLINE.map((l) => box({}, l))),
  box({ position: 'absolute', left: 62, top: 486, flexDirection: 'column', fontSize: 40, fontWeight: 700, lineHeight: 1.18, letterSpacing: '-0.02em', color: '#c6f432' }, LINE.map((l) => box({}, l))),
]);
writeFileSync(new URL('../site/public/og.png', import.meta.url), new Resvg(await satori(tree as any, { width: 1200, height: 630, fonts })).render().asPng());
