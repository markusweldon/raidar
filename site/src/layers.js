/**
 * The defences as layers. Attacks fall from the top, and each layer that is switched on does to them
 * what the page says it would have done. The switches and the numbers are ordinary page elements.
 */
import { $, animate, calm, fit } from './dom.js';
import { outcomes } from './stops.js';

const RED = '255,77,79', AMBER = '245,197,66', LIME = '198,244,50', TOP = 5;

export function layers(root) {
  const box = root.querySelector('.stack'), canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
  const switches = [...box.querySelectorAll('.switch')], data = switches.map((b) => JSON.parse(b.dataset.fits)), names = switches.map((b) => b.querySelector('span').textContent);
  const items = [...$('l-through').children], attacks = items.map((li) => li.firstChild), total = attacks.length, on = data.map(() => false);
  const count = (list, what) => list.filter((x) => x === what).length, helped = (list) => total - count(list, 'none');
  let result = outcomes(data, on, total), W, H, left, step, rows = [], floor, picked = -1, sparks = [], lit = on.map(() => 0), shown = 0;
  const drops = Array.from({ length: total }, (_, i) => ({ y: -((i * 0.618) % 1) * 1.1, speed: 0.2 + ((i * 7) % 5) * 0.018 }));

  function layout() {
    [W, H] = fit(canvas, ctx);
    const top = canvas.getBoundingClientRect().top, wide = innerWidth > 860, at = switches.map((b) => b.getBoundingClientRect());
    left = wide ? at[0].width + 34 : 4; step = (W - left - 6) / total; floor = H - 20;
    rows = at.map((r) => (wide ? r.top + r.height / 2 : r.bottom + 15) - top);
  }
  const x = (i) => left + step * (i + 0.5);
  /** Where a line changes: at the first layer that limits the damage, and where it ends, if it does. */
  const path = (i) => { let less = Infinity; for (let k = 0; k < rows.length; k++) if (on[k] && data[k][i]) { if (data[k][i] === 'out') return { less, end: rows[k], k }; less = Math.min(less, rows[k]); } return { less, end: floor, k: -1 }; };

  let before = performance.now();
  function draw(now) {
    const dt = Math.min(0.05, Math.max(0, (now - before) / 1000));
    before = now;
    ctx.clearRect(0, 0, W, H);
    rows.forEach((y, k) => {
      lit[k] += calm ? on[k] - lit[k] : (on[k] - lit[k]) * Math.min(1, dt * 9);
      ctx.fillStyle = `rgba(169,190,214,${0.1 * (1 - lit[k])})`; ctx.fillRect(left, y - 1, W - left - 6, 2);
      if (lit[k] < 0.01) return;
      const w = (W - left - 6) * lit[k];
      ctx.fillStyle = `rgba(${LIME},.1)`; ctx.fillRect(left, y - 9, w, 18);
      ctx.fillStyle = `rgba(${LIME},.5)`; ctx.fillRect(left, y - 1.5, w, 3);
    });
    const size = Math.min(17, step - 3);
    for (let i = 0; i < total; i++) {
      const { less, end, k } = path(i), cx = x(i), hot = i === picked, d = drops[i];
      const line = (from, to, color) => { if (to <= from) return; ctx.strokeStyle = color; ctx.lineWidth = hot ? 3 : Math.min(2, step / 7); ctx.beginPath(); ctx.moveTo(cx, from); ctx.lineTo(cx, to); ctx.stroke(); };
      line(0, Math.min(less, end), `rgba(${RED},${hot ? 1 : 0.42})`);
      line(less, end, `rgba(${AMBER},${hot ? 1 : 0.42})`);
      if (k >= 0) line(end, floor - size, 'rgba(169,190,214,.07)');
      // A dot where a layer fits this attack, bright once that layer is on and the attack reaches it.
      rows.forEach((y, r) => {
        const what = data[r][i];
        if (!what) return;
        const live = on[r] && y <= end + 1;
        ctx.fillStyle = live ? `rgb(${what === 'out' ? LIME : AMBER})` : 'rgba(169,190,214,.34)';
        ctx.beginPath(); ctx.arc(cx, y, live ? Math.min(7, step * 0.34) : Math.min(3, step * 0.2), 0, 7); ctx.fill();
      });
      if (!calm) {
        d.y += d.speed * dt;
        const y = d.y * H;
        if (y > end) { if (d.y > 0) sparks.push({ x: cx, y: end, t: 0, c: k >= 0 ? LIME : less < end ? AMBER : RED }); d.y = -0.05 - ((i * 0.37 + now / 9000) % 0.35); }
        else if (y > 0) {
          const c = y > less ? AMBER : RED, tail = ctx.createLinearGradient(0, y - 46, 0, y);
          tail.addColorStop(0, `rgba(${c},0)`); tail.addColorStop(1, `rgba(${c},1)`);
          ctx.strokeStyle = tail; ctx.lineWidth = Math.min(4, step / 3); ctx.beginPath(); ctx.moveTo(cx, Math.max(0, y - 46)); ctx.lineTo(cx, y); ctx.stroke();
        }
      }
      const c = { none: RED, less: AMBER, out: LIME }[result[i]];
      ctx.fillStyle = `rgba(${c},${hot ? 1 : 0.85})`; ctx.beginPath(); ctx.roundRect(cx - size / 2, floor - size / 2, size, size, 4); ctx.fill();
    }
    sparks = sparks.filter((s) => (s.t += dt) < 0.5);
    for (const s of sparks) { ctx.strokeStyle = `rgba(${s.c},${(1 - s.t / 0.5) * 0.9})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 4 + s.t * 34, 0, 7); ctx.stroke(); }
  }

  const wake = animate(canvas, draw);
  function tick() {
    const goal = helped(result);
    shown += Math.sign(goal - shown);
    $('l-big').firstChild.textContent = shown;
    if (shown !== goal) setTimeout(tick, 28);
  }
  function update() {
    result = outcomes(data, on, total);
    const good = helped(result), picks = on.filter(Boolean).length;
    switches.forEach((b, k) => b.setAttribute('aria-pressed', on[k]));
    for (const what of ['none', 'less', 'out']) $(`l-${what}-n`).textContent = count(result, what);
    items.forEach((li, i) => { li.hidden = result[i] !== 'none'; });
    if (calm) { shown = good; $('l-big').firstChild.textContent = good; } else tick();
    $('l-say').textContent = !picks ? 'Nothing is switched on yet, so they all get through.' : good === total ? `All ${total} would have been blocked or held back.` : `${good} of ${total} would have been blocked or held back. ${total - good} still get${total - good === 1 ? 's' : ''} through.`;
    // The most useful one to add: the switch that helps with the most attacks nothing else has touched.
    const gain = on.map((is, k) => (is ? 0 : helped(outcomes(data, on.map((o, j) => o || j === k), total)) - good)), best = gain.indexOf(Math.max(...gain));
    $('l-next').textContent = picks && gain[best] > 0 ? `Best one to add next: ${names[best].toLowerCase()}. It helps with ${gain[best]} more.` : '';
    $('l-none').disabled = !picks;
    $('l-top').disabled = on.slice(0, TOP).every(Boolean);
    if (picked >= 0) read(picked);
    wake();
  }
  function read(i) {
    picked = i;
    const link = Object.assign(document.createElement('a'), { href: attacks[i].href, textContent: attacks[i].textContent });
    const by = names.filter((_, k) => on[k] && data[k][i]).map((n) => n.toLowerCase());
    $('l-read').replaceChildren(link, `: ${{ none: 'gets through', less: 'damage limited', out: 'kept out' }[result[i]]}${by.length ? ` (${by.join(', ')})` : ''}.`);
    wake();
  }

  let queue = [];
  const halt = () => { queue.forEach(clearTimeout); queue = []; };
  /** The first five go on one after another, so you see what each adds. */
  const five = () => { halt(); queue = on.slice(0, TOP).flatMap((is, k) => (is ? [] : [setTimeout(() => { on[k] = true; update(); }, calm ? 0 : k * 420)])); };
  switches.forEach((b, k) => { b.onclick = () => { halt(); on[k] = !on[k]; update(); }; });
  $('l-top').onclick = five;
  $('l-none').onclick = () => { halt(); on.fill(false); update(); };
  // They go on by themselves the first time the layers are in view, unless the visitor gets there first.
  const first = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    first.disconnect();
    queue = [setTimeout(() => { if (!on.some(Boolean)) five(); }, calm ? 0 : 900)];
  });
  first.observe(box);
  const aim = (e) => { const r = canvas.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - left) / step); if (i >= 0 && i < total && i !== picked) read(i); };
  canvas.onpointermove = aim; canvas.onpointerdown = aim;
  layout();
  new ResizeObserver(() => { layout(); wake(); }).observe(box);
  document.fonts?.ready.then(() => { layout(); wake(); });
  update();
}
