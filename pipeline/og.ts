/** Draws each page's 1200 by 630 link-preview image. */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { figure, PAINT } from './figures.ts';
import { along, type Finding } from './findings.ts';
import type { Page } from './pages.ts';

const require = createRequire(import.meta.url);
const font = (family: string, weight: 500 | 700) => ({
  name: family, weight, style: 'normal' as const,
  data: readFileSync(require.resolve(`@fontsource/${family}/files/${family}-latin-${weight}-normal.woff2`)),
});
export const fonts = [font('space-grotesk', 700), font('space-grotesk', 500), font('jetbrains-mono', 500), font('jetbrains-mono', 700)];
export const logo = `data:image/svg+xml;base64,${readFileSync(new URL('../site/src/logo.svg', import.meta.url)).toString('base64')}`;
export const box = (style: object, children: unknown) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

/** The 3D scene for a finding, saved by pipeline/scenes.ts. The counts are in the name, so a picture that is out of date is never used. */
export const scenePath = (f: Finding) => new URL(`./scenes/${f.id}-${f.groups!.map((g) => g.found.length).join('-')}.jpg`, import.meta.url);

/** A finding: its number and words on the left, its drawing on the right. */
function finding(f: Finding, line: string) {
  const color = PAINT[f.tone][1], W = 560, H = 380, step = H / (f.hours?.length ?? 1);
  const lanes = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="run"><stop stop-color="#ff4d4f" stop-opacity=".08"/><stop offset="1" stop-color="#ff4d4f"/></linearGradient></defs>${f.hours!.map((h, i) => { const x = (Number(along(h)) / 100) * (W - 24) + 12, y = step * (i + 0.5); return `<rect y="${y - 7}" width="${W}" height="14" rx="7" fill="#151c2a"/><rect y="${y - 7}" width="${x}" height="14" rx="7" fill="url(#run)"/><circle cx="${x}" cy="${y}" r="13" fill="#ff4d4f"/>`; }).join('')}</svg>`;
  const photo = f.groups && existsSync(scenePath(f)) && `data:image/jpeg;base64,${readFileSync(scenePath(f)).toString('base64')}`;
  // The moving dashes only make sense on the page.
  const svg = f.groups ? figure(f.shape!, f.groups).replace(/<path class="pulse"[^>]*>/g, '') : lanes();
  const words = box({ position: 'absolute', left: 0, top: 0, boxSizing: 'border-box', width: 1200, height: 630, flexDirection: 'column', justifyContent: 'space-between', padding: '48px 56px 44px', color: '#f2f5fa', fontFamily: 'space-grotesk', borderLeft: `14px solid ${color}` }, [
    box({ justifyContent: 'space-between', alignItems: 'center' }, [{ type: 'img', props: { src: logo, width: 213, height: 58 } }, box({ fontSize: 30, color: '#c6f432' }, 'raidar.dev')]),
    box({ justifyContent: 'space-between', alignItems: 'center' }, [
      box({ flexDirection: 'column', width: 490 }, [
        box({ alignItems: 'flex-end', color }, [box({ fontSize: 210, fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.02em' }, f.big), box({ fontSize: 48, fontWeight: 700, marginLeft: 22, marginBottom: 14, color: '#a9b3c4' }, f.of)]),
        box({ fontSize: 46, fontWeight: 700, lineHeight: 1.1, letterSpacing: '-0.025em', marginTop: 26 }, f.heading),
      ]),
      ...(photo ? [] : [{ type: 'img', props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, width: 580, height: 394 } }]),
    ]),
    box({ fontSize: 27, fontWeight: 500, color: '#a9b3c4' }, line),
  ]);
  return box({ position: 'relative', width: 1200, height: 630, background: '#0a0e16' }, [...(photo ? [{ type: 'img', props: { src: photo, width: 656, height: 492, style: { position: 'absolute', left: 548, top: 62 } } }] : []), words]);
}

export async function image({ card }: Page): Promise<Buffer> {
  const size = card.figure ? 60 : card.big.length > 60 ? 64 : card.big.length > 32 ? 76 : 104;
  const tree = card.finding ? finding(card.finding, card.line) : box({ boxSizing: 'border-box', width: 1200, height: 630, flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', background: '#0a0e16', color: '#f2f5fa', fontFamily: 'space-grotesk', borderLeft: '14px solid #ff4d4f' }, [
    box({ justifyContent: 'space-between', alignItems: 'center' }, [
      { type: 'img', props: { src: logo, width: 235, height: 64 } },
      box({ fontFamily: 'jetbrains-mono', fontSize: 26, color: '#a9b3c4' }, card.kicker),
    ]),
    box({ flexDirection: 'column' }, [
      ...(card.figure ? [box({ fontFamily: 'jetbrains-mono', fontSize: 170, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.07em', color: '#ff4d4f' }, card.figure)] : []),
      box({ fontSize: size, fontWeight: 700, lineHeight: 1.08, letterSpacing: '-0.03em', marginTop: card.figure ? 14 : 0 }, card.big),
    ]),
    box({ justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 32, fontWeight: 500 }, [
      box({ color: '#a9b3c4', maxWidth: 780 }, card.line),
      box({ color: '#c6f432' }, 'raidar.dev'),
    ]),
  ]);
  return Buffer.from(new Resvg(await satori(tree as any, { width: 1200, height: 630, fonts })).render().asPng());
}
