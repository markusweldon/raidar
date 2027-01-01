/**
 * The findings as scenes: one server for each attack, lit by what the finding says about it. The engine
 * is the replays' own. Each finding stands its servers in its own way, with its own camera.
 */
import { animate, calm } from './dom.js';
import { world } from './world.js';

const TAU = Math.PI * 2;
/** How each answer lights its servers. Anything else stays dark. */
const LIGHT = { red: 'full', lime: 'good', white: 'plain', yellow: 'finding', limeline: 'soft' };
const loud = (g) => g.tone === 'red' || g.tone === 'lime';
const flat = (groups) => groups.flatMap((g, group) => g.names.map((_, k) => ({ g, group, k }))).map((m, i) => ({ ...m, i }));

/** Servers in each lane of the race, and how long the whole race runs, in seconds. */
const LANE = 24, RACE = 11;
/** A stretched clock, the same one as the lines in pipeline/findings.ts: 5 minutes at 0, 4 days at 1. */
const elapsed = (k) => { const m = 5 * 1152 ** k, h = Math.ceil(m / 60 - 0.01); return m < 59.5 ? `${Math.round(m)} min` : h <= 24 ? `${h} h` : `${Math.floor(h / 24)} d ${h % 24} h`; };

const STAGES = {
  /** A lane for each attack, lighting up as its time passes. The last server lit stands tall. */
  race(groups) {
    return { reach: 13, race: true, sway: 0.1, view: { target: [-0.7, 0.9, -0.2], dist: 31, pitch: 0.72, yaw: 1.36 },
      spots: flat(groups).map(({ g, group, k }) => ({ group, x: -11 + k * 0.95, z: 8.4 - group * 2.4, w: 0.78, h: k === g.fill - 1 ? 2.9 : 0.34 })) };
  },
  /** A block for each grade. The better the evidence, the taller it stands. */
  columns(groups) {
    const tall = [5, 3.1, 1.9, 0.9], x0 = [-6.6, -1.9, 2.9, 7.1];
    return { reach: 12, sway: 0.16, view: { target: [0.3, 1.5, -0.4], dist: 23, pitch: 0.42, yaw: 1.12 },
      spots: flat(groups).map(({ group, k }) => ({ group, x: x0[group] + ((k % 3) - 1) * 1.55, z: 3 - Math.floor(k / 3) * 1.55 - (group ? 0 : 0.4), w: 1.18, h: tall[group] + ((k * 7) % 4) * 0.12 })) };
  },
  /** Standing round the machine that did the work. */
  ring(groups) {
    const all = flat(groups);
    return { reach: 11, hub: true, sway: 0.3, view: { target: [0, 1.1, 0], dist: 19.5, pitch: 0.5, yaw: 1.1 },
      spots: all.map(({ g, group, i }) => { const a = (i / all.length) * TAU + 0.35, r = 7.6; return { group, x: Math.cos(a) * r, z: Math.sin(a) * r, w: 1.08, h: loud(g) ? 2.7 : g.tone === 'white' ? 2.1 : 1.5 }; }) };
  },
  /** Ranks of servers, all dark but the ones that matter, which stand in the middle of them. */
  doors(groups) {
    const all = flat(groups), places = Array.from({ length: all.length }, (_, i) => [(i % 6) - 2.5, Math.floor(i / 6) - 2]).sort((a, b) => Math.hypot(a[0], a[1] - 0.2) - Math.hypot(b[0], b[1] - 0.2));
    return { reach: 10, sway: 0.34, view: { target: [0, 1.3, 0.2], dist: 18.5, pitch: 0.42, yaw: 0.95 },
      spots: all.map(({ g, group, i }) => ({ group, x: places[i][0] * 2.25, z: places[i][1] * 2.25, w: 1.35, h: loud(g) ? 4.1 : g.tone === 'hollow' ? 1.1 : 2.1 + ((i * 7) % 5) * 0.1 })) };
  },
  /** In a half circle facing the attacker, who keeps trying the ones that held. */
  barrier(groups) {
    const all = flat(groups), inner = groups[0].names.length;
    return { reach: 12, hub: true, tries: true, sway: 0.2, view: { target: [0, 1.2, 3.4], dist: 21, pitch: 0.46, yaw: 1.35 },
      spots: all.map(({ group, k }) => { const n = group ? all.length - inner : inner, a = 0.2 + ((k + 0.5) / n) * (Math.PI - 0.4), r = group ? 11 : 6.6; return { group, x: Math.cos(a) * r, z: Math.sin(a) * r, w: group ? 1.05 : 1.3, h: group ? 1.35 + ((k * 7) % 4) * 0.12 : 2.8 }; }) };
  },
  /** One machine in the middle, tied to the attacks it turned up in. */
  web(groups) {
    const all = flat(groups);
    return { reach: 12, hub: true, ties: true, sway: 0.3, view: { target: [0, 0.6, 0], dist: 25, pitch: 0.6, yaw: 0.9 },
      spots: all.map(({ g, group, i }) => { const j = (i * 7) % all.length, a = (j / all.length) * TAU, r = 5.6 + ((j * 5) % 3) * 2.5; return { group, x: Math.cos(a) * r, z: Math.sin(a) * r, w: 1.15, h: g.tone === 'steel' ? 1.3 : 2.4 }; }) };
  },
  /** Scattered over the dark, found as the sweep goes by. */
  scope(groups) {
    const all = flat(groups);
    return { reach: 11, sway: 0.4, view: { target: [0, 0.6, 0], dist: 23, pitch: 0.6, yaw: 0.7 },
      spots: all.map(({ g, group, i }) => { const j = (i * 11) % all.length, a = j * 2.39996, r = 1.2 + Math.sqrt(j / all.length) * 8.6; return { group, x: Math.cos(a) * r, z: Math.sin(a) * r, w: 1.15, h: loud(g) ? 2.3 : 1.2 }; }) };
  },
};

const LIVE = []; // phones allow only a few 3D scenes at once, so the ones left behind make room
function start(box) {
  const groups = JSON.parse(box.dataset.groups).map((g) => (g.share ? { ...g, fill: Math.max(1, Math.round(g.share * LANE)), names: Array(LANE).fill(g.names[0]) } : g)), line = box.querySelector('.peek'), rest = line?.textContent, old = box.querySelector('canvas'), canvas = old.cloneNode();
  old.replaceWith(canvas); // a canvas whose scene was let go can't be used again
  const stage = { ...STAGES[box.dataset.shape](groups), shift: Number(box.dataset.shift ?? 0) };
  // A tall narrow box sees less to each side, so stand further back.
  stage.view.dist *= 0.87 * Math.max(1, 1.34 / (canvas.clientWidth / canvas.clientHeight));
  stage.centers = [];
  let scene = null, gone = false;
  try { scene = world(canvas, groups.map((g) => ({ count: g.names.length })), calm, undefined, stage); } catch (e) { console.warn('Findings: no 3D here.', e); }
  if (!scene) return null; // the picture behind it stays
  const all = flat(groups), lit = all.filter(({ g, k }) => LIGHT[g.tone] && !(k >= g.fill)).sort((a, b) => (stage.race ? a.k - b.k : loud(b.g) - loud(a.g))), clock = box.querySelector('.elapsed span'), still = calm || box.dataset.still !== undefined;
  let before = performance.now(), time = 0, next = 0, tries = 0, picked = null;
  const light = (m, live) => scene.set({ group: m.group, state: LIGHT[m.g.tone], unsent: !(stage.hub && (stage.ties || m.g.tone === 'red')) }, m.k, live);
  if (still) for (const m of lit) light(m, false);
  animate(canvas, (now) => {
    if (gone) return;
    const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
    before = now; time += dt;
    while (!still && next < lit.length && time > (stage.race ? 0.6 + (lit[next].k / LANE) * RACE : 0.35 + next * 0.085)) {
      const m = lit[next++];
      light(m, true);
      if (m.k === m.g.fill - 1 && !picked) line.textContent = `${m.g.label}: ${m.g.names[0][1]}`;
    }
    if (stage.race) {
      const run = still ? 1 : Math.min(1, Math.max(0, (time - 0.6) / RACE)), last = Math.max(...groups.map((g) => g.share));
      clock.textContent = elapsed(Math.min(run, last));
      if (!still && time > RACE + 5) { time = next = 0; scene.clear(); }
    }
    if (!still && stage.tries && time > 2 + tries * 0.34) { const n = groups[0].names.length; scene.run(0, (tries++ * 5) % n); }
    scene.frame(dt);
  })();
  box.classList.add('on');
  /** The server nearest the pointer. */
  const near = (e) => {
    const r = canvas.getBoundingClientRect(), [px, py] = [e.clientX - r.left, e.clientY - r.top];
    return all.map((m) => { const s = scene.spot(m.group, m.k), p = scene.screen([s.x, s.h * 0.5, s.z]); return { m, d: p ? Math.hypot(p[0] - px, p[1] - py) : Infinity }; }).reduce((a, b) => (b.d < a.d ? b : a));
  };
  const show = (m) => {
    picked = m;
    if (!line) { canvas.title = m ? m.g.names[m.k][1] : ''; return; }
    if (!m) { line.textContent = rest; return; }
    const [href, title] = m.g.names[m.k];
    line.replaceChildren(Object.assign(document.createElement('a'), { href, textContent: title }), `: ${m.g.label.toLowerCase()}`);
  };
  const aim = (e) => { const { m, d } = near(e); if (d < 46) { if (m !== picked) show(m); } else if (picked && e.pointerType === 'mouse') show(null); canvas.style.cursor = d < 46 ? 'pointer' : ''; };
  canvas.onpointermove = aim;
  canvas.onpointerdown = aim;
  // A mouse has already seen the name, so a click opens it. A finger gets the name first, as a link.
  canvas.onclick = (e) => { if (e.pointerType !== 'touch' && picked && near(e).d < 46) location.href = picked.g.names[picked.k][0]; };
  return { box, stop() { gone = true; box.classList.remove('on'); canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); } };
}

export function stages(boxes) {
  const visible = new Set();
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) visible[isIntersecting ? 'add' : 'delete'](target);
    for (const box of visible) {
      if (LIVE.some((s) => s.box === box)) continue;
      // Only a scene that is off screen makes room, so nothing in view ever goes blank.
      const spare = LIVE.length >= 3 ? LIVE.findIndex((s) => !visible.has(s.box)) : -1;
      if (spare >= 0) LIVE.splice(spare, 1)[0].stop();
      const scene = start(box);
      if (scene) LIVE.push(scene);
    }
  }, { rootMargin: '120px 0px' });
  for (const b of boxes) seen.observe(b);
}
