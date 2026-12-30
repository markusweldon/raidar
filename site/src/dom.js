export const $ = (id) => document.getElementById(id);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const ms = (iso) => Date.parse(iso);
export const clock = (t) => new Date(t).toISOString().slice(11, 16);
export const day = (t, month = 'long') => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month, timeZone: 'UTC' }).replace(/Sept$/, 'Sep');

/** Runs `frame` while `el` is on screen and the tab is visible; draws once if motion is off. */
export function animate(el, frame) {
  let visible = true, raf = 0;
  const loop = (now) => { frame(now); raf = visible && !calm && !document.hidden ? requestAnimationFrame(loop) : 0; };
  const wake = () => { raf ||= requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(el);
  document.addEventListener('visibilitychange', wake);
  return wake;
}

/** Sizes a canvas to its box at screen resolution and returns its width and height in CSS pixels. */
export function fit(canvas, ctx) {
  const { width, height } = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(width * d), h = Math.round(height * d);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return [width, height];
}
