/**
 * The drawings behind the findings. Each finding has its own, and every attack appears in it once. The
 * same drawing goes on the page, where each mark opens its attack, and in the share picture. Nothing in
 * them is text, because the share picture can't load fonts for it: the key beside them says it all.
 */
import { attackUrl, type Json } from '../site/src/cards.ts';

/** Red is what the attackers did, lime is what was proven or held, yellow is unsure. The rest stays quiet. */
export const PAINT = {
  red: ['#ff4d4f', '#ff4d4f'], lime: ['#c6f432', '#c6f432'], white: ['#f2f5fa', '#f2f5fa'],
  limeline: ['#1d2a1a', '#8fb02a'], yellow: ['#3a3017', '#f5c542'], steel: ['#26324a', '#3a4966'], hollow: ['#0d121c', '#2e3a52'],
} as const;
export type Tone = keyof typeof PAINT;
export interface Group { label: string; tone: Tone; found: Json[] }
export type Shape = 'columns' | 'ring' | 'doors' | 'barrier' | 'web' | 'scope';

export const WIDTH = 560, HEIGHT = 380;
const TAU = Math.PI * 2, r1 = (n: number) => Math.round(n * 10) / 10;
type Mark = { c: Json; g: Group; i: number; k: number };
const marks = (groups: Group[]): Mark[] => groups.flatMap((g, gi) => g.found.map((c, k) => ({ c, g, k, i: groups.slice(0, gi).reduce((n, x) => n + x.found.length, 0) + k })));
const paint = (t: Tone, more = '') => `fill="${PAINT[t][0]}" stroke="${PAINT[t][1]}" ${more}`;
const loud = (t: Tone) => t === 'red' || t === 'lime';
const mark = ({ c, g }: Mark, inner: string, back = '') => `<a class="m" href="${attackUrl(c)}" tabindex="-1" data-name="${c.title}: ${g.label.toLowerCase()}">${back}${inner}</a>`;

const SHAPES: Record<Shape, (groups: Group[]) => string> = {
  /** One stack for each answer. */
  columns(groups) {
    const size = 38, step = 44, wide = WIDTH / groups.length;
    return marks(groups).map((m) => {
      const x = r1(wide * groups.indexOf(m.g) + (wide - step * 2 + step - size) / 2 + (m.k % 2) * step), y = HEIGHT - 14 - size - Math.floor(m.k / 2) * step;
      return mark(m, `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="7" stroke-width="2" ${paint(m.g.tone)}/>`, loud(m.g.tone) ? `<rect class="halo" x="${x - 7}" y="${y - 7}" width="${size + 14}" height="${size + 14}" rx="13" fill="${PAINT[m.g.tone][1]}" opacity=".16"/>` : '');
    }).join('') + groups.map((_, i) => `<path d="M${r1(wide * i + 14)} ${HEIGHT - 4}H${r1(wide * (i + 1) - 14)}" stroke="#2a3449" stroke-width="3"/>`).join('');
  },
  /** One slice of a ring for each attack. */
  ring(groups) {
    const all = marks(groups), cx = WIDTH / 2, cy = HEIGHT / 2, at = (a: number, r: number) => `${r1(cx + Math.cos(a) * r)} ${r1(cy + Math.sin(a) * r)}`;
    return all.map((m) => {
      const a = (m.i / all.length) * TAU - TAU / 4 + 0.022, b = ((m.i + 1) / all.length) * TAU - TAU / 4 - 0.022, out = loud(m.g.tone) ? 184 : 168, into = 112;
      return mark(m, `<path d="M${at(a, into)}L${at(a, out)}A${out} ${out} 0 0 1 ${at(b, out)}L${at(b, into)}A${into} ${into} 0 0 0 ${at(a, into)}Z" stroke-width="2" stroke-linejoin="round" ${paint(m.g.tone)}/>`);
    }).join('');
  },
  /** A wall of doors. The ones that matter stand open, with light behind them. */
  doors(groups) {
    const w = 42, h = 92, sx = 55, sy = 122;
    return marks(groups).map((m) => {
      const x = (m.i % 10) * sx + 9, y = Math.floor(m.i / 10) * sy + 22, door = `M${x} ${y + h}V${y + 12}a12 12 0 0 1 12 -12h${w - 24}a12 12 0 0 1 12 12V${y + h}Z`;
      const lit = `<path d="${door}" ${paint(m.g.tone)} stroke-width="2"/><path d="M${x} ${y + h}V${y + 12}a12 12 0 0 1 12 -12L${x + 20} ${y + 15}V${y + h + 11}Z" fill="#571c26" stroke="#ff4d4f" stroke-width="2" stroke-linejoin="round"/>`;
      return loud(m.g.tone) ? mark(m, lit, `<rect class="halo" x="${x - 8}" y="${y - 9}" width="${w + 16}" height="${h + 20}" rx="18" fill="#ff4d4f" opacity=".2"/>`)
        : mark(m, `<path d="${door}" ${paint(m.g.tone, m.g.tone === 'hollow' ? 'stroke-dasharray="4 5"' : '')} stroke-width="2"/>${m.g.tone === 'hollow' ? '' : `<circle cx="${x + w - 9}" cy="${y + h / 2 + 4}" r="2.6" fill="#7a8aa8"/>`}`);
    }).join('');
  },
  /** Attacks coming down. The first group meets a wall. Nobody knows what ended the rest, so they fade out. */
  barrier(groups) {
    const all = marks(groups), step = WIDTH / all.length, held = groups[0]!.found.length, wall = 236;
    return all.map((m) => {
      const x = r1(step * (m.i + 0.5)), hit = m.g === groups[0], from = 10 + ((m.i * 37) % 60);
      const hot = `<rect x="${x - step / 2}" y="0" width="${r1(step)}" height="${HEIGHT}" fill="transparent"/>`;
      return mark(m, hit ? `<path class="draw" pathLength="1" d="M${x} ${from}V${wall - 12}" stroke="#ff4d4f" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="${x}" cy="${wall - 12}" r="7" fill="#ff4d4f"/>`
        : `<path d="M${x} ${from}V${wall - 10}" stroke="#4a5873" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M${x} ${wall + 6}V${HEIGHT - 20 - ((m.i * 23) % 50)}" stroke="#35425c" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 11" fill="none"/>`, hot);
    }).join('') + `<rect class="halo" x="-4" y="${wall - 8}" width="${r1(step * held + 4)}" height="34" rx="15" fill="#c6f432" opacity=".18"/><rect x="0" y="${wall}" width="${r1(step * held - 4)}" height="16" rx="6" fill="#c6f432"/>`;
  },
  /** One tool in the middle, tied to the attacks it turned up in. */
  web(groups) {
    const all = marks(groups), cx = WIDTH / 2, cy = HEIGHT / 2;
    const spot = (i: number): [number, number] => { const a = (i / all.length) * TAU - TAU / 4, near = i % 2 ? 0.8 : 1; return [r1(cx + Math.cos(a) * 258 * near), r1(cy + Math.sin(a) * 168 * near)]; };
    const ties = all.filter((m) => m.g.tone !== 'steel').map((m) => {
      const [x, y] = spot(m.i), d = `M${cx} ${cy}Q${r1(cx + (x - cx) * 0.55 + (y - cy) * 0.16)} ${r1(cy + (y - cy) * 0.55 - (x - cx) * 0.1)} ${x} ${y}`;
      if (m.g.tone !== 'red') return `<path d="${d}" fill="none" stroke="${PAINT[m.g.tone][1]}" stroke-width="2.5" stroke-dasharray="5 7" opacity=".7"/>`;
      // The bright dash waits behind the middle, and moves out along the line on the page.
      return `<path class="draw" pathLength="1" d="${d}" fill="none" stroke="#ff4d4f" stroke-width="2.5" opacity=".7"/><path class="pulse" style="animation-delay:-${(m.i * 0.37) % 2.8}s" pathLength="1" stroke-dasharray=".05 2" d="${d}" fill="none" stroke="#ffd0d0" stroke-width="4" stroke-linecap="round"/>`;
    });
    return ties.join('') + all.map((m) => { const [x, y] = spot(m.i), quiet = m.g.tone === 'steel'; return mark(m, `<circle cx="${x}" cy="${y}" r="${quiet ? 9 : 12}" stroke-width="3" ${paint(m.g.tone)}/>`, `<circle class="${m.g.tone === 'red' ? 'halo' : ''}" cx="${x}" cy="${y}" r="20" fill="${m.g.tone === 'red' ? '#ff4d4f' : 'transparent'}" opacity=".16"/>`); }).join('')
      + `<circle class="halo" cx="${cx}" cy="${cy}" r="58" fill="#ff4d4f" opacity=".16"/><rect x="${cx - 30}" y="${cy - 30}" width="60" height="60" rx="14" fill="#12080c" stroke="#ff4d4f" stroke-width="4"/><path d="M${cx - 13} ${cy - 11}l11 11l-11 11M${cx + 4} ${cy + 12}h12" stroke="#ff4d4f" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  },
  /** Our own scope: what shows up on it, and what we only know by other means. */
  scope(groups) {
    const all = marks(groups), cx = WIDTH / 2, cy = HEIGHT / 2, R = 182;
    return [1 / 3, 2 / 3, 1].map((k) => `<circle cx="${cx}" cy="${cy}" r="${r1(R * k)}" fill="none" stroke="#2e3a52" stroke-width="2"/>`).join('')
      + `<g class="beam-arm"><circle cx="${cx}" cy="${cy}" r="${R}" fill="none"/><path d="M${cx} ${cy}L${cx} ${cy - R}A${R} ${R} 0 0 0 ${r1(cx - R * 0.64)} ${r1(cy - R * 0.768)}Z" fill="#c6f432" opacity=".1"/><path d="M${cx} ${cy}V${cy - R}" stroke="#c6f432" stroke-width="3"/></g>`
      + all.map((m) => { const j = (m.i * 11) % all.length, a = j * 2.39996 + 0.6, r = Math.sqrt((j + 1.2) / (all.length + 1)) * R * 0.95, x = r1(cx + Math.cos(a) * r), y = r1(cy + Math.sin(a) * r), lit = loud(m.g.tone);
        return mark(m, `<circle cx="${x}" cy="${y}" r="${lit ? 9 : 7}" stroke-width="2" ${paint(m.g.tone)}/>`, `<circle class="${lit ? 'halo' : ''}" cx="${x}" cy="${y}" r="17" fill="${lit ? '#ff4d4f' : 'transparent'}" opacity=".22"/>`); }).join('');
  },
};

export const figure = (shape: Shape, groups: Group[]) => `<svg xmlns="http://www.w3.org/2000/svg" class="plot p-${shape}" viewBox="0 0 ${WIDTH} ${HEIGHT}" aria-hidden="true">${SHAPES[shape](groups)}</svg>`;
