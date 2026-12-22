/**
 * Regenerate public/og-card.png (1200x630) and public/icon-512.png from the
 * brand mark and the Inter font, so share images match the site.
 *
 *   npx playwright-core install chromium   # once
 *   node scripts/build-brand-images.mjs
 *
 * Set CHROMIUM_PATH to use an existing Chromium instead.
 */
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const font = (await readFile("node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2")).toString("base64");

const mark = (size, background = true) => `<svg width="${size}" height="${size}" viewBox="0 0 40 40">
  ${background ? '<rect x="1" y="1" width="38" height="38" rx="11" fill="#0B1220" stroke="#243049" stroke-width="1"/>' : ""}
  <path d="M9 27V13.5L19.5 23.2L30 13.5V27" fill="none" stroke="#EFF6FF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M19.5 23.2V29" stroke="#10B981" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="9" cy="12" r="2.1" fill="#2563EB"/><circle cx="30" cy="12" r="2.1" fill="#10B981"/>
</svg>`;

const page = (body, css) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url(data:font/woff2;base64,${font}) format("woff2"); font-weight: 100 900; }
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: Inter, sans-serif; background: #0B1220; color: #F8FAFC; overflow: hidden; }
${css}</style><body>${body}</body>`;

const card = page(
  `<div class="glow a"></div><div class="glow b"></div>
  <main>
    <header>${mark(64)}<span>MarqClean <em>AI</em></span></header>
    <p class="eyebrow">Your Business Operations, Simplified.</p>
    <h1>Stop wasting hours<br>on spreadsheets.</h1>
    <p class="lead">Clean data, reconcile transactions, automate repetitive work<br>and report from one place.</p>
    <footer><ul><li>Data cleaning</li><li>Reconciliation</li><li>Reporting</li><li>Priced in rand</li></ul><span>marqcleanai.vertexsg.co.za</span></footer>
  </main>`,
  `body { width: 1200px; height: 630px; position: relative; }
  .glow { position: absolute; border-radius: 50%; filter: blur(90px); }
  .glow.a { width: 520px; height: 420px; right: -120px; top: -80px; background: rgba(37, 99, 235, .45); }
  .glow.b { width: 420px; height: 320px; left: 260px; bottom: -220px; background: rgba(16, 185, 129, .28); }
  main { position: relative; height: 100%; padding: 58px 76px; display: flex; flex-direction: column; }
  header { display: flex; align-items: center; gap: 18px; font-size: 32px; font-weight: 700; letter-spacing: -.5px; }
  header em { font-style: normal; font-weight: 600; color: #60A5FA; }
  .eyebrow { margin-top: 52px; color: #34D399; font-size: 24px; font-weight: 600; }
  h1 { margin-top: 14px; font-size: 76px; line-height: 1.06; font-weight: 800; letter-spacing: -2.5px; }
  .lead { margin-top: 24px; color: #CBD5E1; font-size: 27px; line-height: 1.45; }
  footer { margin-top: auto; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid rgba(148, 163, 184, .25); padding-top: 24px; }
  ul { display: flex; gap: 12px; list-style: none; }
  li { border: 1px solid rgba(148, 163, 184, .35); border-radius: 999px; padding: 8px 18px; font-size: 19px; color: #E2E8F0; }
  footer span { color: #93C5FD; font-size: 20px; }`,
);

// Full-bleed with the mark inside the maskable safe zone.
const icon = page(mark(400, false), `body { width: 512px; height: 512px; display: grid; place-items: center; }`);

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--no-sandbox"] });
try {
  for (const [file, html, width, height] of [
    ["public/og-card.png", card, 1200, 630],
    ["public/icon-512.png", icon, 512, 512],
  ]) {
    const tab = await browser.newPage({ viewport: { width, height } });
    await tab.setContent(html, { waitUntil: "load" });
    await tab.evaluate(() => document.fonts.ready);
    const png = await tab.screenshot({ type: "png" });
    if (png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height) throw new Error(`Unexpected size for ${file}`);
    await writeFile(file, png);
    console.log(`wrote ${file} ${width}x${height} (${png.length} bytes)`);
    await tab.close();
  }
} finally {
  await browser.close();
}
