/**
 * Saves the 3D scenes that go in the findings' share pictures. Not part of the build. The pictures have
 * their counts in their names, so after the counts change, the plain drawing is used until this is run
 * again. It needs Chrome, and a browser driver that isn't one of our dependencies:
 *
 *   npm i --no-save playwright-core && npm run build && npm run preview -- --port 4391 &
 *   npm run scenes
 */
import { readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { shareable } from './findings.ts';
import { scenePath } from './og.ts';
import { loadAll } from './validate.ts';

const driver = 'playwright-core', { chromium } = await import(process.env.DRIVER ?? driver);
const dir = new URL('./scenes/', import.meta.url), browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
// Motion off: every server is lit and the camera stands still.
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await page.goto('http://localhost:4391/findings');
await page.addStyleTag({ content: '.scene3::before{display:none}.nav{display:none}' });
for (const file of readdirSync(dir)) rmSync(new URL(file, dir));
for (const f of shareable(loadAll()[0]!).filter((x) => x.groups)) {
  const view = page.locator(`#${f.id} .view`);
  await view.scrollIntoViewIfNeeded();
  await page.locator(`#${f.id} .scene3.on`).waitFor();
  await page.waitForTimeout(1200);
  await view.screenshot({ path: fileURLToPath(scenePath(f)), type: 'jpeg', quality: 86 });
}
await browser.close();
