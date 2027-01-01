/**
 * Movement as things scroll into view. Each one runs once, and the page is complete without it: with
 * reduced motion, or no scripts, everything is simply there.
 */
import { calm } from './dom.js';

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const play = (el, from, delay = 0, duration = 520) => el.animate([from, {}], { delay, duration, easing: EASE, fill: 'backwards' });
const CARDS = '.row,.camp,.claims>article,.how>.card,.rules>.card,.ranks>li,.fact,.fam,.counts,.times,.card.pad:not(.fact)';

/** Counts up to a number already on the page. Anything that isn't a plain number is left alone. */
function countUp(el) {
  const text = el.textContent, [, before, digits, after] = text.match(/^(\D{0,2})([\d,]+)(\+?)$/) ?? [];
  const to = Number(digits?.replaceAll(',', ''));
  if (!to || to < 3) return;
  const start = performance.now(), step = (now) => {
    const k = Math.min(1, Math.max(0, (now - start) / 900));
    el.textContent = k < 1 ? before + Math.round(to * (1 - (1 - k) ** 3)).toLocaleString('en-US') + after : text;
    if (k < 1) requestAnimationFrame(step);
  };
  step(start);
}

const SHOW = [
  ['.plot', (el) => {
    [...el.querySelectorAll('.m')].forEach((x, i) => play(x, { opacity: 0, transform: 'scale(.3)' }, i * 30, 460));
    [...el.querySelectorAll('.draw')].forEach((x, i) => x.animate([{ strokeDasharray: '0 1' }, { strokeDasharray: '1 0' }], { delay: 250 + i * 45, duration: 800, easing: EASE, fill: 'backwards' }));
  }],
  ['.level>i,.run>i', (el) => play(el, { width: '0%' }, 120, 1000)],
  ['.route', (el) => [...el.children].forEach((x, i) => play(x, { opacity: 0, transform: 'translateX(-18px)' }, 150 + i * 260, 620))],
  ['.stat b,.fact .big,.ranks .top b', countUp],
];

export function motion() {
  if (calm || !('IntersectionObserver' in window)) return;
  const jobs = new Map(), add = (el, job) => jobs.set(el, [...(jobs.get(el) ?? []), job]);
  for (const [what, job] of SHOW) for (const el of document.querySelectorAll(what)) add(el, job);
  // Cards rise a little as they arrive. Ones already on screen stay put, so nothing blinks on load.
  for (const el of document.querySelectorAll(CARDS)) if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); add(el, (x) => { x.classList.remove('wait'); play(x, { opacity: 0, transform: 'translateY(22px)' }); }); }
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) if (isIntersecting) { seen.unobserve(target); for (const job of jobs.get(target)) job(target); }
    // A fast scroll can jump right past something. Anything now above the screen is simply shown.
    for (const el of document.querySelectorAll('.wait')) if (el.getBoundingClientRect().top < 0) el.classList.remove('wait');
  }, { rootMargin: '0px 0px -6% 0px' });
  for (const el of jobs.keys()) seen.observe(el);
}
