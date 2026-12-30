import { reliveUrl, replayUrl } from './cards.ts';
import { $, calm, clock, day, fit, ms } from './dom.js';

/**
 * Fills the server squares in a fixed scattered order. The report gives the first and last
 * break-in but not the ones between, so the order means nothing and the page says so.
 */
function scatter(count, first) {
  const order = [...Array(count).keys()];
  let seed = 7;
  for (let i = count - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const k = order.indexOf(first);
  [order[0], order[k]] = [order[k], order[0]];
  const rank = [];
  order.forEach((cell, i) => { rank[cell] = i; });
  return rank;
}

function serversView({ firstAt, lastAt, tasks, groups }) {
  const total = groups.reduce((n, g) => n + g.total, 0);
  // The first one recorded was a city server: the first square of the last group.
  const rank = scatter(total, total - groups.at(-1).total);
  $('picture').innerHTML = groups.map((g) => `<div class="grp"><h4><span>${g.name}</span><span>${g.total}</span></h4><div class="cells">${Array.from({ length: g.total }, (_, i) => `<i class="c${i < g.fullControl ? ' full' : ''}"></i>`).join('')}</div></div>`).join('')
    + '<div class="key"><span><i class="c on"></i>Backdoor working</span><span><i class="c on full"></i>Full control of the machine</span></div>';
  const cells = [...document.querySelectorAll('.cells .c')], from = ms(firstAt), to = ms(lastAt);
  return (t) => {
    const p = (t - from) / (to - from), open = p < 0 ? 0 : Math.min(total, 1 + Math.floor(p * (total - 1)));
    let full = 0;
    cells.forEach((cell, i) => {
      const on = rank[i] < open;
      cell.classList.toggle('on', on);
      if (on && cell.classList.contains('full')) full++;
    });
    $('nums').innerHTML = `<div><b>${open}</b><span>servers</span></div><div class="r"><b>${full}</b><span>fully controlled</span></div><div><b>${p < 0 ? 0 : Math.min(tasks, Math.round(p * tasks))}</b><span>AI agent tasks</span></div>`;
  };
}

/** Time since `from`: days once it runs past two, unless the source only gives dates. */
function counter({ from, label }, precision) {
  return (t) => {
    const mins = Math.max(0, Math.floor((t - ms(from)) / 6e4)), days = Math.floor(mins / 1440), hours = Math.floor(mins / 60);
    const text = precision === 'day' ? `${days} day${days === 1 ? '' : 's'}` : days >= 2 ? `${days}d ${hours % 24}h` : `${hours}h ${mins % 60}m`;
    $('nums').innerHTML = `<div><b>${text}</b><span>${label}</span></div>`;
  };
}

/** Two or more periods of attack, for sources that time the periods but not the events inside them. */
function wavesView(r) {
  $('picture').innerHTML = `<div class="waves">${r.waves.map((w) => `<div class="wave"><b>${w.name}</b><span>${w.targets}</span><div class="meter"><i></i></div><p></p></div>`).join('')}</div>`;
  const els = [...document.querySelectorAll('.wave')], count = counter(r.counter, r.precision);
  return (t) => {
    r.waves.forEach((w, i) => {
      const p = Math.min(1, Math.max(0, (t - ms(w.from)) / (ms(w.to) - ms(w.from))));
      els[i].classList.toggle('on', t >= ms(w.from));
      els[i].querySelector('i').style.width = `${p * 100}%`;
      els[i].querySelector('p').textContent = p === 1 ? w.result : t >= ms(w.from) ? 'Under way' : 'Not started';
    });
    count(t);
  };
}

function networkView(r) {
  const { nodes } = r, count = counter(r.counter, r.precision), when = (n) => (r.precision === 'day' ? day(ms(n.at), 'short') : clock(ms(n.at)));
  $('picture').innerHTML = `<div class="chain">${nodes.map((n) => `<div class="node${n.held ? ' held' : ''}"><b>${n.name}</b><span></span></div>`).join('')}</div>`;
  const els = [...document.querySelectorAll('.node')];
  return (t) => {
    nodes.forEach((n, i) => {
      const on = t >= ms(n.at);
      if (on && i && !els[i].classList.contains('on')) trace(els[i - 1], els[i]);
      els[i].classList.toggle('on', on);
      els[i].lastChild.textContent = on ? `${n.reached}, ${when(n)}` : 'Not yet';
    });
    count(t);
  };
}

/* A thin line from one system to the next as the attacker moves. */
let traces = [], tracing = 0;
function trace(a, b) {
  if (calm) return;
  const at = (el) => { const s = $('stage').getBoundingClientRect(), r = el.getBoundingClientRect(); return [r.left + r.width / 2 - s.left, r.top + r.height / 2 - s.top]; };
  traces.push({ from: at(a), to: at(b), start: performance.now() });
  tracing ||= requestAnimationFrame(drawTraces);
}
function drawTraces(now) {
  const canvas = $('lines'), ctx = canvas.getContext('2d'), [w, h] = fit(canvas, ctx);
  ctx.clearRect(0, 0, w, h);
  traces = traces.filter((l) => now - l.start < 1100);
  for (const { from: [ax, ay], to: [bx, by], start } of traces) {
    const p = Math.max(0, now - start) / 1100, k = Math.min(1, p * 4);
    ctx.strokeStyle = `rgba(255,77,79,${(0.55 * (1 - p)).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k); ctx.stroke();
  }
  tracing = traces.length ? requestAnimationFrame(drawTraces) : 0;
}

export function replays(all) {
  let r, t, step, shown, playing = false, speed = 1, last = 0, drawPicture;

  function load(next) {
    r = { ...next, a: ms(next.from), b: ms(next.to) };
    step = shown = -1;
    $('title').textContent = r.title;
    $('subtitle').textContent = r.subtitle;
    $('tabs').innerHTML = all.map((x, i) => `<button data-replay="${i}" aria-pressed="${x.id === r.id}">${x.tab}</button>`).join('');
    $('ticks').innerHTML = r.steps.map((s) => `<i class="tick" style="left:${((ms(s.at) - r.a) / (r.b - r.a)) * 100}%"></i>`).join('');
    $('steps').innerHTML = r.steps.map((s, i) => `<li><button data-step="${i}"><b>${s.label ?? (r.precision === 'day' ? day(ms(s.at)) : `${day(ms(s.at), 'short')}, ${clock(ms(s.at))}`)}</b><span>${s.title}</span></button></li>`).join('');
    $('note').innerHTML = `${r.note} Source: <a href="${r.source.url}">${r.source.name}</a>. All times are UTC.${all.length > 1 ? ` <a href="${replayUrl(r)}">Link to this replay</a>` : ''} <a href="${reliveUrl(r)}">Relive it full screen</a>`;
    const dated = r.evidence.items[0].label.includes(' ');
    $('evidence').innerHTML = `<header>${r.evidence.title}<span></span></header><ol class="${dated ? 'r0' : ''}" tabindex="0" aria-label="${r.evidence.title}">${r.evidence.items.map((e) => `<li hidden><time datetime="${e.at}">${e.label}</time><code>${e.what}</code><span>${e.text}</span></li>`).join('')}<li class="none">Nothing yet.</li></ol>`;
    drawPicture = r.servers ? serversView(r.servers) : r.waves ? wavesView(r) : networkView(r);
    seek(ms(r.startAt));
  }

  function seek(to) {
    t = Math.min(r.b, Math.max(r.a, to));
    const p = (t - r.a) / (r.b - r.a);
    const daily = r.precision === 'day', year = new Date(t).getUTCFullYear();
    const now = r.steps.findLastIndex((s) => t >= ms(s.at)), undated = r.steps[now]?.when; // the source gives no date
    $('clock').textContent = undated ?? (daily ? day(t, 'short') : clock(t));
    $('clock').classList.toggle('daily', daily);
    $('date').textContent = daily ? year : `${day(t)} ${year}, UTC`;
    $('seek').value = Math.round(p * 1000);
    $('seek').setAttribute('aria-valuetext', undated ?? `${day(t)} ${clock(t)}`);
    $('fill').style.width = `${p * 100}%`;
    $('stage').classList.toggle('done', t >= r.b);
    drawPicture(undated ? ms(r.steps.findLast((s, i) => i < now && !s.when).at) : t);
    showEvidence();
    if (Math.max(0, now) !== step) showStep(Math.max(0, now));
  }

  function showStep(i) {
    step = i;
    const { title, text, move } = r.steps[i];
    $('what').innerHTML = `<h3>${title}</h3><p>${text}</p>`;
    $('move').innerHTML = `<h3>Your move: ${move.title[0].toLowerCase()}${move.title.slice(1)}</h3><p>${move.text}</p>`;
    document.querySelectorAll('#steps button').forEach((b, k) => {
      b.classList.toggle('on', k === i);
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  function showEvidence() {
    const { items } = r.evidence, n = items.filter((e) => ms(e.at) <= t).length;
    if (n === shown) return;
    shown = n;
    const list = $('evidence').lastChild;
    [...list.children].forEach((li, i) => {
      if (i === items.length) { li.hidden = n > 0; return; }
      li.hidden = i >= n;
      li.classList.toggle('new', i === n - 1);
    });
    $('evidence').querySelector('header span').textContent = `${n} of ${items.length}`;
    list.scrollTop = list.scrollHeight;
  }

  function play(on) {
    playing = on;
    $('toggle').textContent = on ? 'Pause' : 'Play';
    if (!on) return;
    if (t >= r.b) seek(r.a);
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!playing) return;
    seek(t + (Math.min(now - last, 100) / 1000) * speed * ((r.b - r.a) / r.seconds));
    last = now;
    if (t >= r.b) play(false); else requestAnimationFrame(tick);
  }
  const jump = (i) => { play(false); seek(ms(r.steps[Math.max(0, Math.min(r.steps.length - 1, i))].at)); };

  $('toggle').onclick = () => { waiting.disconnect(); play(!playing); };
  $('back').onclick = () => jump(step - 1);
  $('next').onclick = () => jump(step + 1);
  $('speed').onclick = () => { speed = speed === 4 ? 1 : speed * 2; $('speed').textContent = `${speed}x`; };
  $('seek').oninput = (e) => { play(false); seek(r.a + (e.target.value / 1000) * (r.b - r.a)); };
  $('steps').onclick = (e) => { const b = e.target.closest('button'); if (b) jump(+b.dataset.step); };
  const open = (next) => {
    waiting.disconnect();
    play(false);
    load(next);
    if (!calm) play(true);
  };
  $('tabs').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) open(all[+b.dataset.replay]);
  };

  // Start by itself the first time it is really on screen, unless motion is off.
  const waiting = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    waiting.disconnect();
    if (!playing && t === ms(r.startAt)) play(true);
  }, { threshold: 0.45 });
  load(all[0]);
  if (!calm) waiting.observe($('picture'));
}
