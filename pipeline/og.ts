/** Draws each page's 1200 by 630 link-preview image. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { along, TICKS, type Finding } from './findings.ts';
import type { Page } from './pages.ts';

const require = createRequire(import.meta.url);
const font = (family: string, weight: 500 | 700) => ({
  name: family, weight, style: 'normal' as const,
  data: readFileSync(require.resolve(`@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`)),
});
export const fonts = [font('space-grotesk', 700), font('space-grotesk', 500), font('jetbrains-mono', 500), font('jetbrains-mono', 700)];
export const logo = `data:image/svg+xml;base64,${readFileSync(new URL('../site/src/logo.svg', import.meta.url)).toString('base64')}`;
export const box = (style: object, children: unknown) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

/** The same colours as styles.css. */
const TONE = { on: '#c6f432', half: '#6f8f12', warn: '#f5c542', grey: '#77839a', off: '#232d40' };
/** A finding's chart: one square per attack with its key, or the timed attacks on a line. */
function plot({ groups, hours }: Finding) {
  if (!groups) {
    const W = 1000, y = 96, marks = hours!.map((h) => `<circle cx="${20 + (Number(along(h)) / 100) * W}" cy="${y - 22}" r="15" fill="#c6f432" stroke="#0a0e16" stroke-width="4"/>`);
    const lines = TICKS.map(([h]) => `<path d="M${20 + (Number(along(h)) / 100) * W} 0V${y}" stroke="#2a3449" stroke-width="2"/>`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1056" height="100">${lines.join('')}<path d="M0 ${y}H1056" stroke="#77839a" stroke-width="3"/>${marks.join('')}</svg>`;
    return box({ position: 'relative', height: 140, width: 1056 }, [
      { type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, width: 1056, height: 100 } },
      ...TICKS.map(([h, label]) => box({ position: 'absolute', top: 108, left: 20 + (Number(along(h)) / 100) * W - 30, fontFamily: 'jetbrains-mono', fontSize: 24, color: '#a9b3c4' }, label)),
    ]);
  }
  const each = groups.flatMap((g) => g.found.map(() => TONE[g.tone])), columns = Math.ceil(each.length / 2), gap = 8, size = Math.min(63, Math.floor((1056 - gap * (columns - 1)) / columns));
  return box({ flexDirection: 'column' }, [
    box({ flexWrap: 'wrap', gap, width: columns * (size + gap) }, each.map((background) => box({ width: size, height: size, borderRadius: 9, background }, []))),
    box({ gap: 30, marginTop: 24, fontSize: 25, whiteSpace: 'nowrap', fontWeight: 500 }, groups.filter((g) => g.found.length).map((g) => box({ alignItems: 'center', gap: 12 }, [
      box({ width: 22, height: 22, borderRadius: 5, background: TONE[g.tone] }, []), box({}, g.label), box({ fontFamily: 'jetbrains-mono', fontWeight: 700 }, String(g.found.length)),
    ]))),
  ]);
}

export async function image({ card }: Page): Promise<Buffer> {
  const size = card.finding ? 56 : card.figure ? 60 : card.big.length > 60 ? 64 : card.big.length > 32 ? 76 : 104;
  const tree = box({ boxSizing: 'border-box', width: 1200, height: 630, flexDirection: 'column', justifyContent: 'space-between', padding: card.finding ? '52px 65px' : '64px 72px', background: '#0a0e16', color: '#f2f5fa', fontFamily: 'space-grotesk', borderLeft: `14px solid ${card.finding ? '#c6f432' : '#ff4d4f'}` }, [
    box({ justifyContent: 'space-between', alignItems: 'center' }, [
      { type: 'img', props: { src: logo, width: 235, height: 64 } },
      box({ fontFamily: 'jetbrains-mono', fontSize: 26, color: '#a9b3c4' }, card.kicker),
    ]),
    box({ flexDirection: 'column' }, [
      ...(card.figure ? [box({ fontFamily: 'jetbrains-mono', fontSize: 170, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.07em', color: '#ff4d4f' }, card.figure)] : []),
      box({ fontSize: size, fontWeight: 700, lineHeight: 1.08, letterSpacing: '-0.03em', marginTop: card.figure ? 14 : 0 }, card.big),
    ]),
    ...(card.finding ? [plot(card.finding)] : []),
    box({ justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 32, fontWeight: 500 }, [
      box({ color: '#a9b3c4', maxWidth: 780 }, card.line),
      box({ color: '#c6f432' }, 'raidar.dev'),
    ]),
  ]);
  return Buffer.from(new Resvg(await satori(tree as any, { width: 1200, height: 630, fonts })).render().asPng());
}
