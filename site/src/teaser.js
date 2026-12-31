/** The government break-in, playing by itself on the home page. The full story is on its own page. */
import { animate, calm, clock, ms } from './dom.js';
import { done, events, lost, turns } from './timeline.ts';
import { shuffle, world } from './world.js';

const SHOW = 34, REST = 4; // seconds

export function teaser(el, r) {
  const v = r.relive, list = events(r).map((e) => ({ ...e, n: 0 })), order = v.groups.map((g) => shuffle(g.count));
  const { group, rank } = v.mine, cell = order[group][rank], canvas = el.querySelector('canvas');
  let scene = null;
  try { scene = world(canvas, v.groups, calm, [group, cell]); } catch (e) { console.warn('Relive: no 3D here.', e); }
  if (!scene) return; // the picture behind it stays
  const own = scene.spot(group, cell), fell = turns(list.find((e) => e.group === group && e.lost), rank);
  const from = Math.min(...list.map((e) => e.from)), to = Math.max(...list.map((e) => e.to));
  const [time, count] = el.querySelector('.ticker').children, layer = el.querySelector('.fly');
  layer.innerHTML = `${'<b></b>'.repeat(5)}<b class="yours"></b>`;
  const says = [...layer.children], yours = says.pop();
  let s = calm ? SHOW * 0.6 : 0, before = performance.now();

  function draw(now) {
    const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
    before = now;
    if (!calm) s += dt;
    if (s > SHOW + REST) { s = 0; scene.clear(); for (const e of list) e.n = 0; }
    const t = from + (to - from) * Math.min(1, s / SHOW);
    for (const e of list) {
      const n = done(e, t);
      for (let k = e.n; k < n; k++) scene.set(e.group, order[e.group][e.skip + k], e.state, !calm, e.say);
      e.n = n;
    }
    scene.frame(dt);
    time.textContent = clock(t);
    count.textContent = `about ${lost(list, t)} of 81 servers open`;
    const put = (b, p, show) => { b.style.opacity = show && p ? 1 : 0; if (p) b.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`; };
    const wide = canvas.clientWidth > 860, inside = (p, half) => p && p[0] - half > (wide ? canvas.clientWidth * 0.4 : 0) && p[0] + half < canvas.clientWidth && p[1] > (wide ? 20 : 90) && p[1] < canvas.clientHeight * (wide ? 0.82 : 0.5);
    const mine = scene.screen([own.x, own.h * 1.9, own.z]), flying = scene.words();
    yours.textContent = t < fell ? 'Yours' : 'Yours fell';
    yours.classList.toggle('fell', t >= fell);
    put(yours, mine, inside(mine, 60));
    const taken = mine ? [[mine[0], mine[1], 60]] : []; // never draw one over another
    says.forEach((b, i) => {
      const f = flying[i], p = f && scene.screen(f.at), half = f ? f.say.length * 4 + 8 : 0;
      if (f) { b.textContent = f.say; b.className = f.hot ? 'hot' : ''; }
      const show = inside(p, half) && f.t > 0.2 && f.t < 1 && !taken.some(([x, y, w]) => Math.abs(p[0] - x) < half + w && Math.abs(p[1] - y) < 28);
      if (show) taken.push([p[0], p[1], half]);
      put(b, p, show);
    });
  }
  scene.look('all', null, true);
  el.classList.add('on');
  animate(el, draw)();
}
