/** Relive: the attack at full screen, as one of the people it happened to. */
import { claims, reliveUrl, replayUrl } from './cards.ts';
import { $, calm, clock, day, ms } from './dom.js';
import { sound } from './sound.js';
import { WHO, at, done, events, lost, refusing, schedule, span, turns } from './timeline.ts';
import { world } from './world.js';

const num = (n) => n.toLocaleString('en-US');
const icon = { back: 'M15 5l-8 7 8 7', next: 'M9 5l8 7-8 7', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z' };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

/** A fixed scattered order. The reports give totals, not the order, and the page says so. */
function shuffle(count) {
  const order = [...Array(count).keys()];
  let seed = 11;
  for (let i = count - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

export function relive(r, campaign, all) {
  const root = $('relive'), v = r.relive, { parts, total } = schedule(r), list = events(r).map((e) => ({ ...e, n: 0 })), daily = r.precision === 'day';
  const order = v.groups.map((g) => shuffle(g.count)), noise = sound();
  const fell = v.mine && turns(list.find((e) => e.group === v.mine.group && e.lost), v.mine.rank);
  const first = Math.min(...list.map((e) => e.from)), moment = (t) => (daily ? day(t) : `${clock(t)} UTC`);
  const oneDay = day(ms(r.from)) === day(ms(r.to)), stamp = (l) => l.label ?? (daily ? day(ms(l.at), 'short') : oneDay ? clock(ms(l.at)) : `${day(ms(l.at), 'short')} ${clock(ms(l.at))}`);
  let scene = null;
  try { scene = world($('world'), v.groups, calm, v.mine && [v.mine.group, order[v.mine.group][v.mine.rank]]); } catch (e) { console.warn('Relive: no 3D here.', e); }
  const mine = scene && v.mine && scene.spot(v.mine.group, order[v.mine.group][v.mine.rank]);

  // Everything said during the show: the steps, extra facts for the long stretches, and the moment yours falls.
  const lines = parts.flatMap((p, i) => [
    { at: p.at, step: i, title: r.steps[i].title, text: r.steps[i].text, look: v.looks[i] },
    ...[...(v.beats ?? []).map((b) => ({ ...b, at: ms(b.at), look: 'all' })), ...(fell ? [{ at: fell, title: 'Yours just fell', text: v.fell, look: 'mine', kind: 'fell' }] : [])]
      .filter((b) => b.at > p.at && b.at <= p.next).sort((a, b) => a.at - b.at).map((b) => ({ ...b, step: i })),
  ]);

  root.insertAdjacentHTML('beforeend', `<div id="marks" aria-hidden="true">${v.groups.map((g) => `<div class="mark"><b>${g.name}</b><span></span></div>`).join('')}${mine ? '<div class="mark me"><b>Yours</b></div>' : ''}</div>${scene ? '<div class="mark ai" aria-hidden="true"><b>The attacker’s AI</b><span></span></div>' : ''}<div id="says" aria-hidden="true">${'<b></b>'.repeat(7)}</div>
<div id="hud" hidden>
  <div class="when"><div id="r-clock"></div><div id="r-date"></div></div>
  <div class="tale" aria-live="polite"><h2 id="r-title"></h2><p id="r-text"></p></div>
  <div class="term"><h3>Attack log<span>Our summary of the records</span></h3><ol id="r-log"></ol></div>
  <ul class="keys">${v.key.hit ? `<li class="hit">${v.key.hit}</li>` : ''}<li>${v.key.miss}</li></ul>
  <div class="bar"><button id="r-catch" class="btn">I’d have caught it by now</button>
    <div class="ctl"><button id="r-back" aria-label="Previous step">${svg(icon.back)}</button><button id="r-play" aria-label="Pause">${svg(icon.pause)}</button><button id="r-next" aria-label="Next step">${svg(icon.next)}</button></div>
    <div class="ticks" id="r-ticks">${parts.map((p) => `<button style="flex:${(p.hold + p.run).toFixed(2)}" aria-label="Go to: ${r.steps[p.step].title}"><i></i></button>`).join('')}</div>
    <button id="r-sound" aria-pressed="false">Sound off</button><a href="${replayUrl(r)}" id="r-exit">Exit</a></div>
</div>
<div class="panel end" id="end" hidden></div>`);
  $('begin').innerHTML = '<button class="btn primary" id="loud">Start with sound</button><button class="btn" id="quiet">Start without sound</button>';

  const marks = [...$('marks').children], ai = root.querySelector('.ai'), says = [...$('says').children], ticks = [...$('r-ticks').children];
  $('marks').classList.toggle('flat', !scene);
  let s = 0, playing = false, started = false, over = false, step = -1, time = parts[0].at, look = null, typed = 0, letters = 0, due = 0, caught = null, line = null, hold = 0, before = performance.now();

  function paint(live) {
    const now = at(parts, s);
    time = now.time;
    if (list.some((e) => done(e, time) < e.n)) { scene?.clear(); for (const e of list) e.n = 0; live = false; }
    for (const e of list) {
      const n = done(e, time);
      for (let k = e.n; k < n; k++) scene?.set(e.group, e.state === 'seen' ? k : order[e.group][e.skip + k], e.state, live, e.say);
      if (live && n > e.n && e.lost) noise.hit();
      e.n = n;
    }
    noise.tension(lost(list, time) / Math.max(1, lost(list, parts.at(-1).at)));
    $('r-clock').textContent = daily ? day(time, 'short') : clock(time);
    const here = new Date(time);
    $('r-date').textContent = daily ? here.getUTCFullYear() : `${day(time, 'short')} ${here.getUTCFullYear()}, UTC. ${here.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} where you are.`;
    v.groups.forEach((g, i) => {
      const own = list.filter((e) => e.group === i), main = own.find((e) => e.lost) ?? own[0];
      marks[i].lastChild.textContent = g.count === 1 ? (main.n ? g.verb : '') : `${num(main.n)} of ${num(g.count)} ${g.verb}`;
      marks[i].classList.toggle('hot', main.lost && main.n > 0);
    });
    const next = lines.findLast((l) => l.step === now.step && l.at <= time) ?? lines.find((l) => l.step === now.step);
    if (next !== line) {
      line = next; step = now.step;
      say(line);
      if (live) line.kind ? noise.fell() : noise.step();
      hold = live ? line.hold ?? (line.kind ? 4 : 0) : 0; // stop the clock so it sinks in
      mood();
      aim(line.look);
    }
    // While the clock runs through a long stretch, pull back to see all of it.
    if (now.running && parts[step].run > 5 && !line.kind) aim('all');
    if (mine) marks.at(-1).classList.toggle('fell', time >= fell);
    due = v.log.filter((l) => ms(l.at) <= time).length;
    if (!live || calm || due < typed) { typed = due; letters = 0; show(); }
    ticks.forEach((b, i) => { const p = parts[i]; b.firstChild.style.width = `${Math.min(1, Math.max(0, (s - p.start) / (p.hold + p.run))) * 100}%`; b.toggleAttribute('aria-current', i === step); });
  }
  /** The log so far, with the line being typed at the end. */
  function show() {
    const part = letters > 0 ? [{ ...v.log[typed], cut: Math.floor(letters) }] : [];
    $('r-log').innerHTML = [...v.log.slice(Math.max(0, typed - 6 + part.length), typed), ...part].map((l) => `<li class="${l.who}"><time>${stamp(l)}</time><b>${WHO[l.who]}</b><span>${l.text.slice(0, l.cut)}${l.cut === undefined ? '' : '<i></i>'}</span></li>`).join('');
    mood();
  }
  function type(dt) {
    if (typed >= due) return;
    if (!letters) noise.file();
    letters += dt * (due - typed > 3 ? 110 : 48);
    if (letters >= v.log[typed].text.length + 12) { typed++; letters = 0; } // a short pause after each line
    show();
  }
  /** The eye follows the log: green once the AI has said no, red again if it gives in. */
  function mood() {
    const no = step >= 0 && line === lines.find((l) => l.step === step) && refusing(v.log.slice(0, typed), parts[step].at);
    scene?.refuse(no);
    if (ai) { ai.classList.toggle('no', no); ai.lastChild.textContent = no ? 'Refusing' : ''; }
  }
  function aim(what) { if (what !== look) { look = what; scene?.look(what, mine, calm); } }
  function say({ title, text, kind = '' }) { const t = $('r-title').parentElement; t.className = `tale ${kind}`; void t.offsetWidth; t.classList.add('fresh'); $('r-title').textContent = title; $('r-text').textContent = text; }
  function play(on) { playing = on; $('r-play').innerHTML = svg(on ? icon.pause : icon.play); $('r-play').setAttribute('aria-label', on ? 'Pause' : 'Play'); }
  function go(i) {
    if (i >= parts.length) return finish();
    s = parts[Math.max(0, i)].start; line = null; look = null;
    paint(false);
  }

  function start(loud) {
    if (started) return;
    started = true;
    if (loud) hear(true);
    $('intro').hidden = true; $('hud').hidden = false; root.classList.add('on'); scene?.room();
    go(0); play(!calm);
    $('r-play').focus({ preventScroll: true });
  }
  async function hear(on) { await noise.toggle(on); $('r-sound').textContent = noise.on ? 'Sound on' : 'Sound off'; $('r-sound').setAttribute('aria-pressed', noise.on); }

  function verdict() {
    if (!caught) return ['You let it run to the end.', v.mine ? `Yours fell at ${moment(fell)}. Press the button next time you think you’d have noticed.` : 'Press the button next time you think you’d have noticed.'];
    if (caught < first) return ['You caught it before it had begun.', 'Most of the people in this story didn’t get the chance.'];
    const n = lost(list, caught), what = v.lost && n ? ` By then, ${v.lost.replace('{n}', num(n))}.` : '';
    const own = fell ? (caught >= fell && caught - fell < 6e4 ? ' Yours had just fallen.' : caught >= fell ? ` Yours had been open for ${span(caught - fell)}.` : ' Yours was still standing.') : '';
    return [`You caught it ${caught - first < 6e4 ? 'as it began' : `${span(caught - first)} in`}.`, `That was ${moment(caught)}.${what}${own}`];
  }
  function finish() {
    if (over) return;
    over = true; play(false);
    s = total; paint(false); aim('all');
    const [title, text] = verdict(), url = location.origin + reliveUrl(r);
    const others = all.filter((x) => x !== r).slice(0, 5), moves = [...new Map(r.steps.map((x) => [x.move.title, x.move])).values()].slice(0, 4);
    $('hud').hidden = true;
    $('end').innerHTML = `<h2 tabindex="-1">${title}</h2><p class="you">${text}</p><div class="cta"><button class="btn primary" id="again">Relive it again</button><button class="btn" id="share">Share your result</button><a class="btn" href="/#affected">Check your own software</a></div>
<section><h3>Claimed vs proven</h3>${claims(campaign)}</section>
<section><h3>What would have stopped it</h3><ul class="stops">${moves.map((m) => `<li><b>${m.title}.</b> ${m.text}</li>`).join('')}</ul></section>
<section><h3>Relive another</h3><div class="others">${others.map((x) => `<a href="${reliveUrl(x)}">${x.title}</a>`).join('')}</div></section>
<p class="s">${v.note} Source: <a href="${r.source.url}">${r.source.name}</a>. <a href="${replayUrl(r)}">See every step</a></p>`;
    $('end').hidden = false; $('end').scrollTop = 0; root.classList.add('over');
    $('end').querySelector('h2').focus({ preventScroll: true });
    $('again').onclick = () => { over = false; caught = null; $('end').hidden = true; $('hud').hidden = false; root.classList.remove('over'); $('r-catch').disabled = false; $('r-catch').textContent = 'I’d have caught it by now'; go(0); play(!calm); };
    $('share').onclick = async () => {
      const words = `${r.title.replace(/\.$/, '')}. ${title.replace('You caught', 'I’d have caught').replace('You let', 'I let')} When would you?`;
      try {
        if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ text: words, url });
        else { await navigator.clipboard.writeText(`${words} ${url}`); $('share').textContent = 'Copied'; }
      } catch (e) { if (e.name !== 'AbortError') $('share').textContent = 'Couldn’t copy'; }
    };
  }

  $('loud').onclick = () => start(true);
  $('quiet').onclick = () => start(false);
  $('r-play').onclick = () => play(!playing);
  $('r-back').onclick = () => go(s - parts[step].start > 2.5 && !calm ? step : step - 1);
  $('r-next').onclick = () => go(step + 1);
  $('r-ticks').onclick = (e) => { const i = ticks.indexOf(e.target.closest('button')); if (i >= 0) go(i); };
  $('r-sound').onclick = () => hear(!noise.on);
  $('r-catch').onclick = () => { caught = time; $('r-catch').disabled = true; $('r-catch').textContent = `You’d have caught it: ${moment(time)}`; };
  addEventListener('keydown', (e) => {
    if (!started || over || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); play(!playing); }
    if (e.key === 'ArrowRight') go(step + 1);
    if (e.key === 'ArrowLeft') go(step - 1);
  });
  if (!calm && scene && matchMedia('(pointer:fine)').matches) addEventListener('pointermove', (e) => { scene.mouse[0] = e.clientX / innerWidth - 0.5; scene.mouse[1] = e.clientY / innerHeight - 0.5; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && noise.on) { noise.toggle(false); root.dataset.quiet = '1'; } else if (root.dataset.quiet) { delete root.dataset.quiet; noise.toggle(true); } });

  function tick(t) {
    const dt = Math.min(0.1, (t - before) / 1000);
    before = t;
    if (playing && !over && hold > 0) hold -= dt;
    else if (playing && !over) { s += dt; if (s >= total) finish(); else paint(true); }
    if (started && !over) type(dt);
    if (scene) {
      scene.frame(dt);
      const tall = innerWidth <= 860;
      const e = scene.screen(scene.eye);
      ai.classList.toggle('show', !over && !!e && (!started || look === 'eye' || look === 'all') && e[1] > (tall && started ? 215 : 40) && e[0] > innerWidth * (tall ? 0.2 : 0.45));
      if (e) ai.style.transform = `translate(${e[0].toFixed(1)}px,${e[1].toFixed(1)}px)`;
      const taken = [], box = root.querySelector('.term').getBoundingClientRect(), floor = tall ? $('r-title').getBoundingClientRect().top - 12 : innerHeight * 0.8;
      const flying = started && !over ? scene.words() : [], tale = $('r-title').parentElement.getBoundingClientRect();
      marks.toReversed().forEach((m, back) => {
        const i = marks.length - 1 - back, secret = v.groups[i]?.hidden && !list.some((e) => e.group === i && e.n);
        const own = mine && i === marks.length - 1, p = scene.screen(own ? [mine.x, mine.h * 1.7, mine.z] : scene.label(i));
        const log = !tall && p && p[0] + m.firstChild.textContent.length * 4.2 > box.left && p[1] < box.bottom + 40;
        const show = !secret && (own || !log) && started && !over && p && p[0] > (tall ? 95 : innerWidth * 0.36) && p[0] < innerWidth - (tall ? 60 : 20) && p[1] > (tall ? 185 : 70) && p[1] < floor && (own || look !== 'mine') && (own || look !== 'eye');
        // Never draw one name over another; yours goes first.
        const half = m.firstChild.textContent.length * 4.2, clash = show && taken.some(([x, y, w]) => Math.abs(x - p[0]) < w + half && Math.abs(y - p[1]) < 38);
        if (show && !clash) taken.push([p[0], p[1], half]);
        m.classList.toggle('show', !!show && !clash);
        if (p) m.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
      });
      says.forEach((b, i) => {
        const f = flying[i], p = f && scene.screen(f.at), half = f ? f.say.length * 3.8 + 8 : 0;
        const clear = p && p[0] > half && p[0] < innerWidth - half && !(p[0] + half > box.left && p[0] - half < box.right && p[1] < box.bottom + 14 && p[1] > box.top - 14) && !(p[0] - half < tale.right && p[1] > tale.top - 14) && !taken.some(([x, y, w]) => Math.abs(x - p[0]) < w + half && Math.abs(y - 8 - p[1]) < 30);
        if (clear) taken.push([p[0], p[1] + 8, half]);
        b.style.opacity = clear ? Math.max(0, Math.min(1, (f.t - 0.16) * 9, (1.08 - f.t) * 9)) : 0;
        if (!p) return;
        if (b.textContent !== f.say) b.textContent = f.say;
        b.className = f.hot ? 'hot' : '';
        b.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-50%)`;
      });
    }
    requestAnimationFrame(tick);
  }
  scene?.look('eye', mine, true);
  requestAnimationFrame(tick);
}
