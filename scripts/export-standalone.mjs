import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';

const mime = {
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

async function inlineAssets(directory) {
  const entries = await readdir(join('public', directory), { withFileTypes: true });
  const lists = await Promise.all(
    entries.map(async (entry) => {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) return inlineAssets(path);
      const contentType = mime[extname(path)];
      if (!contentType) return [];
      const bytes = await readFile(join('public', path));
      return [[`/${path}`, `data:${contentType};base64,${bytes.toString('base64')}`]];
    }),
  );
  return lists.flat();
}

const files = Object.fromEntries(
  (await Promise.all(['assets', 'fighters', 'fonts'].map(inlineAssets))).flat(),
);
const index = await readFile('dist/index.html', 'utf8');
const moduleTag = /<script type="module"[^>]* src="(\/assets\/[^"]+\.js)"><\/script>/;
const styleTag = /<link rel="stylesheet"[^>]* href="(\/assets\/[^"]+\.css)">/;
const modulePath = index.match(moduleTag)?.[1];
const stylePath = index.match(styleTag)?.[1];
if (!modulePath || !stylePath) throw new Error('Build the app before exporting standalone HTML.');

const js = await readFile('dist' + modulePath, 'utf8');
const css = (await readFile('dist' + stylePath, 'utf8')).replace(
  /url\((['"]?)(\/[^)'"]+)\1\)/g,
  (_match, _quote, path) => {
    if (!files[path]) throw new Error('Missing offline style asset ' + path);
    return `url("${files[path]}")`;
  },
);
// CSS already carries its font faces. Don't duplicate those base64 strings in the JS map.
const browserFiles = Object.fromEntries(
  Object.entries(files).filter(([url]) => !url.startsWith('/fonts/')),
);
// The single-file edition has no network dependencies, even when served from a
// web origin. Image/audio fallbacks must also resolve to an embedded asset.
const html = index
  .replace(
    '<meta charset="UTF-8" />',
    (tag) =>
      tag +
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src data: blob:; base-uri 'none'">`,
  )
  .replace(/\s*<link rel="manifest"[^>]*>/, '')
  .replace(/href="(\/assets\/icons\/[^"]+)"/g, (match, path) =>
    files[path] ? `href="${files[path]}"` : match,
  )
  .replace(
    'src="/assets/icons/icon-192.png"',
    () => 'src="' + files['/assets/icons/icon-192.png'] + '"',
  )
  .replace(styleTag, () => `<style>${css}</style>`)
  .replace(
    moduleTag,
    () =>
      `<script>window.__rouletteFiles=${JSON.stringify(browserFiles)};</script><script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`,
  );
if (
  /<(?:link|img|script)\b[^>]*(?:href|src)=["'](?:https?:|\/)/i.test(
    html.replace(/<script(?: [^>]*)?>[\s\S]*?<\/script>/g, '<script>'),
  )
) {
  throw new Error('Standalone markup still has a network asset.');
}
const output = process.argv[2] ?? 'work/standalone/脳THEルーレット.html';
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
console.log(`Wrote ${output} with ${Object.keys(files).length} embedded assets`);
