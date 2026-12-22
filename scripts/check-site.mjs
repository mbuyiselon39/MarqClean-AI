/**
 * Release checks on the source and the built site. Run after `npm run build`.
 * Covers the canonical host, deployment files and the design-system rules in
 * docs/design-reference.md.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const HOST = "https://marqcleanai.vertexsg.co.za";
const read = (path) => readFileSync(path, "utf8");
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const failures = [];
const check = (ok, message) => ok || failures.push(message);

/* Canonical host: always without www. */
const sitemap = read("public/sitemap.xml");
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check(read("index.html").includes(`${HOST}/`), "index.html does not use the production host");
check(read("seo.ts").includes(`const SITE_URL = "${HOST}";`), "seo.ts SITE_URL changed");
check(locations.length > 0 && locations.every((url) => url.startsWith(`${HOST}/`)), "sitemap has URLs on another host");
check(read("public/robots.txt").includes(`${HOST}/sitemap.xml`), "robots.txt does not point to the sitemap");
for (const file of ["index.html", "seo.ts", ...walk("src"), ...walk("public"), ...walk("server")]) {
  check(!read(file).includes("//www.marqcleanai"), `${file} uses the www host`);
}

/* Deployment files. */
const redirects = read("public/_redirects").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
check(redirects.some(([from, to, status]) => from === "/*" && to === "/index.html" && status === "200"), "SPA fallback rewrite is missing");
const redirected = new Set(redirects.filter(([, , status]) => status !== "200").map(([from]) => from));
for (const url of locations) check(!redirected.has(new URL(url).pathname), `sitemap lists a redirected page: ${url}`);
const og = readFileSync("public/og-card.png");
check(og.subarray(1, 4).toString() === "PNG" && og.readUInt32BE(16) === 1200 && og.readUInt32BE(20) === 630, "og-card.png is not a 1200x630 PNG");
check(existsSync("docs/design-reference.md"), "docs/design-reference.md is missing");

/* Design system. */
const styles = walk("src/styles").filter((f) => f.endsWith(".css"));
for (const file of styles) {
  const css = read(file);
  check(!/text-align:\s*justify|hyphens:\s*auto/.test(css), `${file}: justified or hyphenated body text`);
  // Elevation is a closed scale of four tokens. Zero-offset spread rings are decoration, not elevation.
  for (const [, value] of css.matchAll(/box-shadow:\s*([^;}]+)/g)) {
    const shadow = value.trim();
    check(shadow === "none" || /^var\(--shadow-[1-4]\)$/.test(shadow) || /^0 0 0 /.test(shadow), `${file}: shadow outside the scale: ${shadow}`);
  }
  for (const [, size] of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) check(Number(size) >= 11, `${file}: ${size}px text is below the 11px floor`);
}
check(walk("src").filter((f) => f.endsWith(".tsx")).every((f) => !/\btext-justify\b|text-\[(?:[0-9]|10)px\]/.test(read(f))), "justified or sub-11px utility classes in components");

/* Self-hosted fonts and Cloudflare Pages limits. */
check(![read("index.html"), ...styles.map(read)].some((s) => /fonts\.(googleapis|gstatic)\.com/.test(s)), "fonts are loaded from a third party");
check(existsSync("dist/index.html"), "dist/ is missing: run the build first");
if (existsSync("dist")) {
  const files = walk("dist");
  const latin = files.filter((f) => /inter-latin-wght[^/]*\.woff2$/.test(f));
  check(latin.length === 1 && statSync(latin[0]).size < 80_000, "the latin font should be one file under 80 KB");
  for (const file of files) check(statSync(file).size < 24 * 1024 * 1024, `${file} is too large for Cloudflare Pages`);
}

if (failures.length) {
  console.error(`Site checks failed:\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`Site checks passed (${locations.length} sitemap URLs, ${styles.length} stylesheets).`);
