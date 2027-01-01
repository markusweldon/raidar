/**
 * The picture of a visitor's result: the attack's own scene, stopped at the moment they caught it, with
 * their time in large letters. It is drawn in the browser, so nothing about the visitor leaves it.
 */
import logo from './logo.svg?raw';
import { world } from './world.js';

const W = 1200, H = 630, SCALE = 1.5;
const TONE = { lime: '#c6f432', red: '#ff4d4f' };

/** Splits words into lines that fit, in the font the context has now. */
export function wrap(ctx, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(longer).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = longer;
  }
  return lines;
}

/** The scene by itself, or null without 3D. `fill` puts its machines in the state they should be in. */
function still(groups, mark, fill) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = `position:fixed;left:-3000px;top:0;width:${W}px;height:${H}px`;
  document.body.append(canvas);
  try {
    const scene = world(canvas, groups, true, mark);
    if (!scene) return null;
    fill(scene);
    scene.look('all', null, true);
    scene.frame(0.02);
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    copy.getContext('2d').drawImage(canvas, 0, 0); // in the same turn, while the drawing is still there
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context')?.loseContext();
    return copy;
  } catch (e) { console.warn('Result: no 3D here.', e); return null; } finally { canvas.remove(); }
}

/** `small` and `big` read as one sentence: "I’d have caught it" "3 hours in". */
export async function picture({ groups, mark, fill, tone, small, big, line, title }) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W * SCALE, height: H * SCALE }), ctx = canvas.getContext('2d');
  const sign = Object.assign(new Image(), { src: `data:image/svg+xml,${encodeURIComponent(logo.replace('<svg ', '<svg width="235" height="64" '))}` });
  const disp = (weight, size) => `${weight} ${size}px "Space Grotesk Variable",sans-serif`;
  await Promise.all([sign.decode(), document.fonts.load(disp(700, 90)), document.fonts.load(disp(500, 28))]).catch(() => {});
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#070a10'; ctx.fillRect(0, 0, W, H);
  const scene = still(groups, mark, fill);
  if (scene) ctx.drawImage(scene, 0, 0, W, H);
  const shade = ctx.createLinearGradient(0, 0, W * 0.72, 0);
  shade.addColorStop(0, '#070a10f5'); shade.addColorStop(0.5, '#070a10c0'); shade.addColorStop(1, '#070a1000');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  const foot = ctx.createLinearGradient(0, H - 170, 0, H);
  foot.addColorStop(0, '#070a1000'); foot.addColorStop(0.55, '#070a10e6'); foot.addColorStop(1, '#070a10');
  ctx.fillStyle = foot; ctx.fillRect(0, H - 170, W, 170);
  ctx.fillStyle = TONE[tone]; ctx.fillRect(0, 0, 14, H);
  ctx.drawImage(sign, 64, 48, 213, 58);

  // The time is as large as it can be in two lines.
  let size = 128, lines;
  do { size -= 4; ctx.font = disp(700, size); ctx.letterSpacing = `${-size * 0.035}px`; lines = wrap(ctx, big, 620); } while (size > 60 && (lines.length > 2 || lines.some((l) => ctx.measureText(l).width > 620)));
  ctx.font = disp(500, 29); ctx.letterSpacing = '0px';
  const under = line ? wrap(ctx, line, 560) : [];
  let y = 330 - ((lines.length * size * 0.96 + under.length * 39) / 2) + 20;
  ctx.font = disp(700, 44); ctx.fillStyle = '#f2f5fa'; ctx.fillText(small, 64, y);
  ctx.font = disp(700, size); ctx.letterSpacing = `${-size * 0.035}px`; ctx.fillStyle = TONE[tone];
  y += 10;
  for (const l of lines) ctx.fillText(l, 60, y += size * 0.96);
  ctx.font = disp(500, 29); ctx.letterSpacing = '0px'; ctx.fillStyle = '#f2f5fa';
  y += 20;
  for (const l of under) ctx.fillText(l, 64, y += 39);
  ctx.font = disp(500, 23); ctx.fillStyle = '#a9b3c4';
  const about = wrap(ctx, title, 760);
  about.forEach((l, i) => ctx.fillText(l, 64, H - 44 - (about.length - 1 - i) * 30));
  ctx.textAlign = 'right'; ctx.font = disp(500, 28); ctx.fillStyle = TONE.lime; ctx.fillText('raidar.dev', W - 56, H - 44);
  return canvas;
}
