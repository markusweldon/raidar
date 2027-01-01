/** The attack at full screen, as one of the people it happened to. */
import { claims, reliveUrl, replayUrl } from './cards.ts';
import { $, calm, clock, day, ms } from './dom.js';
import { WHO, at, done, events, falls, lost, refusing, schedule, span } from './timeline.ts';
import { picture } from './result.js';
import { shuffle, world } from './world.js';

const num = (n) => n.toLocaleString('en-US');
const icon = { back: 'M15 5l-8 7 8 7', next: 'M9 5l8 7-8 7', pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z' };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;


export function relive(r, campaign, all) {
  const root = $('relive'), v = r.relive, { parts, total } = schedule(r), list = events(r).map((e) => ({ ...e, n: 0 })), daily = r.precision === 'day';
  const order = v.groups.map((g) => shuffle(g.count));
  const fell = v.mine && falls(list, v.mine);
  const first = Math.min(...list.map((e) => e.from)), undated = (t) => r.steps.findLast((x) => ms(x.at) <= t)?.when, moment = (t) => undated(t) ?? (daily ? day(t) : `${clock(t)} UTC`);
  const oneDay = day(ms(r.from)) === day(ms(r.to)), stamp = (l) => l.label ?? (daily ? day(ms(l.at), 'short') : oneDay ? clock(ms(l.at)) : `${day(ms(l.at), 'short')} ${clock(ms(l.at))}`);
  let scene = null;
  try { scene = world($('world'), v.groups, calm, v.mine && [v.mine.group, order[v.mine.group][v.mine.rank]]); } catch (e) { console.warn('Relive: no 3D here.', e); }
  const mine = scene && v.mine && scene.spot(v.mine.group, order[v.mine.group][v.mine.rank]);

  // Everything said during the show: the steps, extra facts for the long stretches, and the moment yours falls.
  const lines = parts.flatMap((p, i) => [
    { at: p.at, step: i, title: r.steps[i].title, text: r.steps[i].text, look: v.looks[i] },
    ...[...(v.beats ?? []).map((b) => ({ ...b, at: ms(b.at), look: 'all' })), ...(fell ? [{ at: fell, title: `${v.mine.name} just got hacked`, text: v.fell, look: 'mine', kind: 'fell' }] : [])]
      .filter((b) => b.at > p.at && b.at <= p.next).sort((a, b) => a.at - b.at).map((b) => ({ ...b, step: i })),
  ]);

  root.insertAdjacentHTML('beforeend', `<div id="marks" aria-hidden="true">${v.groups.map((g) => `<div class="mark"><b>${g.name}</b><span></span></div>`).join('')}${mine ? `<div class="mark me"><b>${v.mine.name}</b></div>` : ''}</div>${scene ? '<div class="mark ai" aria-hidden="true"><b>The attacker’s AI</b><span></span></div>' : ''}
<div id="hud" hidden>
  <div class="when"><div id="r-clock"></div><div id="r-date"></div></div>
  <div class="tale" aria-live="polite"><h2 id="r-title"></h2><p id="r-text"></p></div>
  <div class="term"><h3>Attack log<span>Our summary of the records</span></h3><ol id="r-log"></ol></div>
  <ul class="keys">${v.key.hit ? `<li class="hit">${v.key.hit}</li>` : ''}<li>${v.key.miss}</li></ul>
  <div class="bar"><button id="r-catch" class="btn">I’d have caught it by now</button>
    <div class="ctl"><button id="r-back" aria-label="Previous step">${svg(icon.back)}</button><button id="r-play" aria-label="Pause">${svg(icon.pause)}</button><button id="r-next" aria-label="Next step">${svg(icon.next)}</button></div>
    <div class="ticks" id="r-ticks">${parts.map((p) => `<button style="flex:${(p.hold + p.run).toFixed(2)}" aria-label="Go to: ${r.steps[p.step].title}"><i></i></button>`).join('')}</div>
    <a href="${replayUrl(r)}" id="r-exit">Exit</a></div>
</div>
<div class="panel end" id="end" hidden></div>`);
  const long = Math.max(1, Math.round(total / 60));
  $('begin').innerHTML = `<button class="btn primary" id="start">Watch the attack</button><small>About ${long} minute${long === 1 ? '' : 's'}. You can pause or skip.</small>`;
  if (mine) $('begin').insertAdjacentHTML('beforebegin', `<p class="whose"><b>${v.mine.name}</b> This label marks you.</p>`);
  scene?.lift(0.52);

  const marks = [...$('marks').children], ai = root.querySelector('.ai'), ticks = [...$('r-ticks').children];
  $('marks').classList.toggle('flat', !scene);
  let s = 0, playing = false, started = false, over = false, step = -1, time = parts[0].at, look = null, typed = 0, letters = 0, due = 0, caught = null, line = null, hold = 0, before = performance.now();

  /** The label on the visitor's own machine says what it is, and then what happened to it. */
  function own(time) {
    if (!mine) return;
    const gone = time >= fell, me = marks.at(-1);
    me.classList.toggle('fell', gone);
    me.firstChild.textContent = gone ? `${v.mine.name}: hacked` : v.mine.name;
  }
  /** Behind the opening words, the attack plays fast and on repeat, so people see what they are about to watch. */
  let ahead = total * (calm ? 0.6 : 0.4);
  function preview(dt) {
    if (!calm) ahead += dt * (total / 32);
    if (ahead > total * 1.08) { ahead = 0; rewind(); }
    const now = at(parts, Math.min(ahead, total));
    for (const e of list) {
      const n = Math.max(e.n, done(e, now.time));
      for (let k = e.n; k < n; k++) scene.set(e, e.state === 'seen' ? k : order[e.group][e.skip + k], !calm);
      e.n = n;
    }
    own(now.time);
    aim(calm ? 'all' : v.looks[now.step]);
  }
  function rewind() { scene?.clear(); for (const e of list) e.n = 0; }

  function paint(live) {
    const now = at(parts, s);
    time = now.time;
    if (list.some((e) => done(e, time) < e.n)) { rewind(); live = false; }
    for (const e of list) {
      const n = done(e, time);
      for (let k = e.n; k < n; k++) scene?.set(e, e.state === 'seen' ? k : order[e.group][e.skip + k], live);
      e.n = n;
    }
    $('r-clock').textContent = r.steps[now.step].when ?? (daily ? day(time, 'short') : clock(time));
    const here = new Date(time);
    $('r-date').textContent = daily ? here.getUTCFullYear() : `${day(time, 'short')} ${here.getUTCFullYear()}, UTC. ${here.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} where you are.`;
    v.groups.forEach((g, i) => {
      const own = list.filter((e) => e.group === i), main = own.find((e) => e.lost) ?? own[0], n = own.reduce((sum, e) => sum + (e.state === main.state ? e.n : 0), 0);
      marks[i].lastChild.textContent = g.count === 1 ? (n ? g.verb : '') : `${num(n)} of ${num(g.count)} ${g.verb}`;
      marks[i].classList.toggle('hot', main.lost && n > 0);
    });
    const next = lines.findLast((l) => l.step === now.step && l.at <= time) ?? lines.find((l) => l.step === now.step);
    if (next !== line) {
      line = next; step = now.step;
      say(line);
      hold = live ? line.hold ?? (line.kind ? 4 : 0) : 0; // stop the clock so it sinks in
      mood();
      aim(line.look);
    }
    // While the clock runs through a long stretch, pull back to see all of it.
    if (now.running && parts[step].run > 5 && !line.kind) aim('all');
    own(time);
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
    letters += dt * (due - typed > 3 ? 110 : 48);
    if (letters >= v.log[typed].text.length + 12) { typed++; letters = 0; } // a short pause after each line
    show();
  }
  /** The attacker's light follows the log: green once the AI has said no, red again if it gives in. */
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

  function start() {
    if (started) return;
    started = true;
    rewind();
    $('intro').hidden = true; $('hud').hidden = false; root.classList.add('on'); scene?.room();
    go(0); play(!calm);
    $('r-play').focus({ preventScroll: true });
  }

  /** What the visitor's result says: a heading and a text for the page, and the words on the picture. */
  function verdict() {
    // Where the report says when the real defenders noticed, compare with them.
    const real = v.real && `${v.real.who} caught it ${caught && day(caught) === day(ms(v.real.at)) ? 'the same day' : `on ${day(ms(v.real.at))}`}.`;
    const fallen = (t) => lost(v.tally === undefined ? list : list.filter((e) => e.group === v.tally), t);
    const toll = (t) => { const n = fallen(t); return v.lost && n ? `${v.lost.replace('{n}', num(n)).replace(new RegExp(`(about )?${n} of the ${n} `), `all ${n} `).replace(/^about 1 /, '1 ')}.` : ''; };
    if (!caught) return { title: 'You let it run to the end.', text: real ? `${real} Press the button next time you think you’d have noticed.` : v.mine ? `${v.mine.name} was hacked at ${moment(fell)}. Press the button next time you think you’d have noticed.` : 'Press the button next time you think you’d have noticed.', tone: 'red', small: 'I let it run', big: 'to the end', line: toll(Infinity) && `In the end, ${toll(Infinity)}` };
    if (caught < first) return { title: 'You caught it before it had begun.', text: 'Most of the people in this story didn’t get the chance.', tone: 'lime', small: 'I’d have caught it', big: 'before it began', line: '' };
    const own = fell && !undated(caught) ? (caught >= fell && caught - fell < 6e4 ? ` ${v.mine.name} had just been hacked.` : caught >= fell ? ` They had been in ${v.mine.name.replace('Your', 'your')} for ${span(caught - fell)}.` : ` ${v.mine.name} was still safe.`) : '';
    const when = undated(caught) ? 'after the break-ins' : caught - first < 6e4 ? 'as it began' : `${span(caught - first).replace(/(\d) /g, '$1\u00a0')} in`, what = toll(caught) && `By then, ${toll(caught)}`;
    return { title: `You caught it ${when}.`, text: `${undated(caught) ? 'The report gives no date for that part' : `That was ${moment(caught)}`}. ${what}${own}${real ? ` ${real}` : ''}`, tone: fallen(caught) && fallen(caught) === fallen(Infinity) ? 'red' : 'lime', small: 'I’d have caught it', big: when, line: what };
  }
  function finish() {
    if (over) return;
    over = true; play(false);
    s = total; paint(false); aim('all');
    const result = verdict(), { title, text } = result, url = location.origin + reliveUrl(r);
    const others = all.filter((x) => x !== r).slice(0, 5), moves = [...new Map(r.steps.map((x) => [x.move.title, x.move])).values()].slice(0, 4);
    $('hud').hidden = true;
    $('end').innerHTML = `<div class="outcome"><div><h2 tabindex="-1">${title}</h2><p class="you">${text}</p><div class="cta"><button class="btn primary" id="share">Share your result</button><a class="btn" id="save" download="raidar-${r.id}.png" hidden>Save the picture</a><button class="btn" id="again">Watch it again</button></div></div><div class="shown" id="shown"></div></div>
<section><h3>Claimed vs proven</h3>${claims(campaign)}</section>
<section><h3>What would have stopped it</h3><ul class="stops">${moves.map((m) => `<li><b>${m.title}.</b> ${m.text}</li>`).join('')}</ul></section>
<section><h3>Watch another</h3><div class="others">${others.map((x) => `<a href="${reliveUrl(x)}">${x.title}</a>`).join('')}</div></section>
<p class="s">${v.note} Source: <a href="${r.source.url}">${r.source.name}</a>. <a href="${replayUrl(r)}">See every step</a></p>`;
    $('end').hidden = false; $('end').scrollTop = 0; root.classList.add('over');
    $('end').querySelector('h2').focus({ preventScroll: true });
    $('again').onclick = () => { over = false; caught = null; $('end').hidden = true; $('hud').hidden = false; root.classList.remove('over'); $('r-catch').textContent = 'I’d have caught it by now'; go(0); play(!calm); };
    const words = `${r.title.replace(/\.$/, '')}. ${result.small} ${result.big}. When would you?`;
    let file = null;
    const until = caught ?? Infinity;
    picture({
      ...result, title: r.title, groups: v.groups, mark: v.mine && [v.mine.group, order[v.mine.group][v.mine.rank]],
      fill: (still) => { for (const e of list) for (let k = 0, n = done(e, until); k < n; k++) still.set(e, e.state === 'seen' ? k : order[e.group][e.skip + k], false); },
    }).then((canvas) => {
      if (!$('shown')) return;
      // A picture, not a canvas, so that it can be held or right-clicked to save it.
      $('shown').replaceChildren(Object.assign(new Image(), { src: canvas.toDataURL('image/png'), alt: `${result.small} ${result.big}. ${result.line}`, width: 1200, height: 630 }));
      canvas.toBlob((blob) => { file = new File([blob], `raidar-${r.id}.png`, { type: 'image/png' }); $('save').href = URL.createObjectURL(blob); $('save').hidden = false; });
    }).catch((e) => console.warn('Result: no picture.', e));
    $('share').onclick = async () => {
      try {
        if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { files: [file], text: `${words} ${url}` } : { text: words, url });
        else { await navigator.clipboard.writeText(`${words} ${url}`); $('share').textContent = 'Copied'; }
      } catch (e) { if (e.name !== 'AbortError') $('share').textContent = 'Couldn’t copy'; }
    };
  }

  $('start').onclick = start;
  $('r-play').onclick = () => play(!playing);
  $('r-back').onclick = () => go(s - parts[step].start > 2.5 && !calm ? step : step - 1);
  $('r-next').onclick = () => go(step + 1);
  $('r-ticks').onclick = (e) => { const i = ticks.indexOf(e.target.closest('button')); if (i >= 0) go(i); };
  // The first press stops the clock on you. The show goes on, and a second press skips to the result.
  $('r-catch').onclick = () => { if (caught) return finish(); caught = time; $('r-catch').textContent = `Caught${undated(time) ? '' : `: ${moment(time)}`}. See your result`; };
  addEventListener('keydown', (e) => {
    if (!started || over || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') { e.preventDefault(); play(!playing); }
    if (e.key === 'ArrowRight') go(step + 1);
    if (e.key === 'ArrowLeft') go(step - 1);
  });
  if (!calm && scene && matchMedia('(pointer:fine)').matches) addEventListener('pointermove', (e) => { scene.mouse[0] = e.clientX / innerWidth - 0.5; scene.mouse[1] = e.clientY / innerHeight - 0.5; });

  function tick(t) {
    const dt = Math.min(0.1, (t - before) / 1000);
    before = t;
    if (playing && !over && hold > 0) hold -= dt;
    else if (playing && !over) { s += dt; if (s >= total) finish(); else paint(true); }
    if (started && !over) type(dt);
    if (scene) {
      if (!started) preview(dt);
      scene.frame(dt);
      const tall = innerWidth <= 860;
      const e = scene.screen(scene.eye);
      // Before the start, labels keep to the part of the picture the words leave free.
      const words = started ? null : $('intro').getBoundingClientRect(), roof = tall && words ? $('intro').querySelector('.kick').getBoundingClientRect().top - 10 : 0;
      const free = (p) => p && (tall ? p[1] > 44 && p[1] < roof && p[0] > 76 && p[0] < innerWidth - 76 : p[0] > words.right + 80 && p[0] < innerWidth - 80 && p[1] > 50 && p[1] < innerHeight - 30);
      const seen = !over && !!e && (started || free(e)) && (!started || look === 'eye' || look === 'all') && e[1] > (tall && started ? 215 : 40) && e[0] > innerWidth * (tall ? 0.2 : 0.45);
      ai.classList.toggle('show', seen);
      if (e) ai.style.transform = `translate(${e[0].toFixed(1)}px,${e[1].toFixed(1)}px)`;
      const taken = seen ? [[e[0], e[1], 70]] : [], box = root.querySelector('.term').getBoundingClientRect(), floor = tall ? $('r-title').getBoundingClientRect().top - 12 : innerHeight * 0.8;
      marks.toReversed().forEach((m, back) => {
        const i = marks.length - 1 - back, secret = v.groups[i]?.hidden && !list.some((e) => e.group === i && e.n);
        const me = mine && i === marks.length - 1, p = scene.screen(me ? [mine.x, mine.h * 1.7, mine.z] : scene.label(i));
        const log = !tall && p && p[0] + m.firstChild.textContent.length * 4.2 > box.left && p[1] < box.bottom + 40;
        const show = !started ? me && free(p) : !secret && (me || !log) && !over && p && p[0] > (tall ? 95 : innerWidth * 0.36) && p[0] < innerWidth - (tall ? 60 : 20) && p[1] > (tall ? 185 : 70) && p[1] < floor && (me || look !== 'mine') && (me || look !== 'eye');
        // Never draw one name over another; yours goes first.
        const half = m.firstChild.textContent.length * 4.2, clash = show && taken.some(([x, y, w]) => Math.abs(x - p[0]) < w + half && Math.abs(y - p[1]) < 38);
        if (show && !clash) taken.push([p[0], p[1], half]);
        m.classList.toggle('show', !!show && !clash);
        if (p) m.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
      });
    }
    requestAnimationFrame(tick);
  }
  scene?.look('eye', mine, true);
  requestAnimationFrame(tick);
}
