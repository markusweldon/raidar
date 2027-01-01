import { attackUrl } from './cards.ts';
import { $, animate, calm, fit } from './dom.js';

const TAU = Math.PI * 2, CELL_W = 9, CELL_H = 21, TURN_MS = 9000;
/** Where each campaign sits on the scope. For looks only, not geography. */
const PLACES = {
  us: ['81 servers', 'US government', -0.52, -0.6], pc: ['Active now', 'PaperCut', 0.12, -0.74], jp: ['10,000 targets', 'Japan', 0.3, -0.34],
  cw: ['1,900+ victims', 'Crypto workers', -0.84, -0.16], hu: ['130 targets', 'Defence suppliers', 0.12, 0.1], cc: ['37 systems', 'Uzbekistan', -0.5, 0.36], et: ['6 days nonstop', 'Finance and betting', 0.02, 0.62],
};

/** On narrow screens the labels need more room, so each dot gets a spot where its label clears the rest. */
const NARROW = { us: [-0.6, -0.5], pc: [0.18, -0.88], jp: [0.1, -0.2], cw: [-0.85, -0.06], hu: [0.05, 0.28], cc: [-0.6, 0.6], et: [-0.05, 0.87] };

/** @param {string[]} words real times and file names; the only text the beam can reveal */
export function radar(campaigns, words) {
  const canvas = $('field'), ctx = canvas.getContext('2d'), box = canvas.parentElement;
  const spots = campaigns.filter((c) => PLACES[c.id]).map((c) => {
    const [figure, name, x, y] = PLACES[c.id];
    const el = Object.assign(document.createElement('a'), { className: 'blip', href: attackUrl(c) });
    el.innerHTML = `<i></i><span><b>${figure}</b>${name}</span>`;
    el.setAttribute('aria-label', `${name}: ${figure}. Read about this attack`);
    box.append(el);
    return { el, x, y, narrow: NARROW[c.id], px: 0, py: 0, angle: 0 };
  });
  let W, H, cx, cy, R, glyphs = [];

  function layout() {
    [W, H] = fit(canvas, ctx);
    const wide = innerWidth > 980;
    R = wide ? Math.min(H * 0.465, W * 0.27, 360) : Math.min(W * 0.45, 210);
    cx = wide ? Math.min(W / 2 + 624, W - 24) - R * 0.98 : W / 2;
    cy = wide ? H * 0.505 : H - R - 24; // styles.css leaves this much room under the text
    const left = box.getBoundingClientRect().left - canvas.getBoundingClientRect().left;
    for (const s of spots) {
      const [x, y] = wide ? [s.x, s.y] : s.narrow;
      s.px = cx + x * R; s.py = cy + y * R;
      s.angle = (Math.atan2(s.py - cy, s.px - cx) + TAU) % TAU;
      s.el.style.left = `${s.px - left}px`; s.el.style.top = `${s.py}px`;
    }
    // Lay the text out once, and keep only the characters inside the scope and clear of labels.
    glyphs = [];
    const cols = Math.ceil(W / CELL_W);
    for (let row = 0, k = 0; row * CELL_H < H; row++) {
      let line = `${words[(row * 7 + 3) % words.length].slice((row * 5) % 9)}   `;
      while (line.length < cols) line += `${words[k++ % words.length]}   `;
      for (let col = 0; col < cols; col++) {
        const x = col * CELL_W, y = row * CELL_H + CELL_H / 2;
        if (line[col] === ' ' || Math.hypot(x - cx, y - cy) > R - 6) continue;
        if (spots.some((s) => x - s.px > -22 && x - s.px < 158 && Math.abs(s.py - y) < 24)) continue;
        glyphs.push([line[col], x, y, Math.atan2(y - cy, x - cx)]);
      }
    }
  }

  function draw(now) {
    const beam = calm ? 5.3 : ((now / TURN_MS) % 1) * TAU;
    ctx.clearRect(0, 0, W, H);
    const tail = ctx.createConicGradient(beam, cx, cy);
    tail.addColorStop(0, 'rgba(169,190,214,0)'); tail.addColorStop(0.7, 'rgba(169,190,214,0)');
    tail.addColorStop(0.998, 'rgba(169,190,214,.17)'); tail.addColorStop(1, 'rgba(169,190,214,0)');
    ctx.fillStyle = tail; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(169,190,214,.13)'; ctx.lineWidth = 1;
    for (const k of [1 / 3, 2 / 3, 1]) { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, TAU); ctx.stroke(); }
    ctx.font = '500 12px "JetBrains Mono Variable",monospace'; ctx.textBaseline = 'middle';
    for (const [char, x, y, angle] of glyphs) {
      const behind = (beam - angle + TAU * 2) % TAU;
      ctx.fillStyle = `rgba(196,210,228,${(0.035 + 0.62 * Math.exp(-behind * 1.5)).toFixed(3)})`;
      ctx.fillText(char, x, y);
    }
    ctx.strokeStyle = 'rgba(198,244,50,.9)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(beam) * R, cy + Math.sin(beam) * R); ctx.stroke();
    for (const s of spots) s.el.classList.toggle('hit', calm || (beam - s.angle + TAU) % TAU < 1.2);
  }

  layout();
  const wake = animate(canvas, draw), relayout = () => { layout(); wake(); };
  new ResizeObserver(relayout).observe(canvas);
  document.fonts?.ready.then(relayout);
}
