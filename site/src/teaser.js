/** The government break-in, playing by itself on the home page. The full story is on its own page. */
import { animate, calm, clock, ms } from './dom.js';
import { done, events, falls, lost } from './timeline.ts';
import { shuffle, world } from './world.js';

const SHOW = 34, REST = 4; // seconds

export function teaser(el, r) {
  const v = r.relive, list = events(r).map((e) => ({ ...e, n: 0 })), order = v.groups.map((g) => shuffle(g.count));
  const { group, rank } = v.mine, cell = order[group][rank], canvas = el.querySelector('canvas');
  let scene = null;
  try { scene = world(canvas, v.groups, calm, [group, cell]); } catch (e) { console.warn('Relive: no 3D here.', e); }
  if (!scene) return; // the picture behind it stays
  const own = scene.spot(group, cell), fell = falls(list, v.mine);
  const from = Math.min(...list.map((e) => e.from)), to = Math.max(...list.map((e) => e.to));
  const [time, count] = el.querySelector('.ticker').children, yours = el.querySelector('.yours');
  let s = calm ? SHOW * 0.6 : 0, before = performance.now();

  function draw(now) {
    const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
    before = now;
    if (!calm) s += dt;
    if (s > SHOW + REST) { s = 0; scene.clear(); for (const e of list) e.n = 0; }
    const t = from + (to - from) * Math.min(1, s / SHOW);
    for (const e of list) {
      const n = done(e, t);
      for (let k = e.n; k < n; k++) scene.set(e, order[e.group][e.skip + k], !calm);
      e.n = n;
    }
    scene.frame(dt);
    time.textContent = clock(t);
    count.textContent = `about ${lost(list, t)} of 81 servers open`;
    const wide = canvas.clientWidth > 860, inside = (p, half) => p && p[0] - half > (wide ? canvas.clientWidth * 0.4 : 0) && p[0] + half < canvas.clientWidth && p[1] > (wide ? 20 : 90) && p[1] < canvas.clientHeight * 0.82;
    const mine = scene.screen([own.x, own.h * 1.9, own.z]);
    yours.textContent = t < fell ? 'Yours' : 'Yours fell';
    yours.classList.toggle('fell', t >= fell);
    yours.style.opacity = inside(mine, 60) ? 1 : 0;
    if (mine) yours.style.transform = `translate(${mine[0].toFixed(1)}px,${mine[1].toFixed(1)}px) translate(-50%,-50%)`;
  }
  scene.look('all', null, true);
  el.classList.add('on');
  animate(el, draw)();
}
