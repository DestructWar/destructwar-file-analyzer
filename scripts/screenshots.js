// Captures the interface with generated files, so no personal file names can appear.
import { mkdir, writeFile, mkdtemp, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { launch, sleep } from './lib/cdp.js';
import { serve } from './serve.js';

const out = path.resolve(import.meta.dirname, '../docs/screenshots');
await mkdir(out, { recursive: true });
const dir = await mkdtemp(path.join(tmpdir(), 'dw-shot-'));
let seed = 11;
const noise = (n) => Buffer.from(Array.from({ length: n }, () => (seed = (seed * 48271) % 2147483647) & 255));
const png = await import('node:fs/promises').then((f) =>
  f.readFile(path.resolve(import.meta.dirname, '../app/favicon.svg')),
);
const report = Buffer.concat([Buffer.from('%PDF-1.7\n'), noise(184000)]);
const photo = Buffer.concat([
  Buffer.from('ffd8ffe000104a46494600010100000100010000ffc000110804380780', 'hex'),
  noise(412000),
]);
const files = {
  'quarterly-report.pdf': report,
  'quarterly-report (copy).pdf': report,
  'photo-001.jpg': photo,
  'photo-001-backup.jpg': photo,
  'logo.svg': png,
  'invoice.pdf': Buffer.concat([
    Buffer.from('MZ\x90\0', 'latin1'),
    Buffer.alloc(56),
    Buffer.from('40000000', 'hex'),
    Buffer.from('PE\0\0\x64\x86', 'latin1'),
    noise(91000),
  ]),
  'settings.json': Buffer.from('{\n  "theme": "dark",\n  "language": "en"\n}\n'),
  'dataset.csv.gz': gzipSync(noise(260000)),
  'notes.txt': Buffer.from('Release checklist\n- run tests\n- write changelog\n'),
  'module.wasm': Buffer.concat([Buffer.from('0061736d01000000', 'hex'), noise(48000)]),
};
const [browser, site] = await Promise.all([launch(), serve()]);
try {
  const when = new Date('2026-01-15T09:30:00');
  for (const [n, d] of Object.entries(files)) {
    await writeFile(path.join(dir, n), d);
    await utimes(path.join(dir, n), when, when);
  }
  const page = await browser.newPage({ width: 1440, height: 860, scale: 1.5 });
  const shot = async (name) => {
    await page.evaluate('document.fonts.ready.then(() => true)');
    await sleep(300);
    await writeFile(path.join(out, `${name}.png`), await page.screenshot());
  };
  await page.goto(site.url);
  await page.waitFor("document.querySelector('#view [aria-pressed=true]')");
  await shot('start');
  await page.setFiles(
    '#files',
    Object.keys(files).map((n) => path.join(dir, n)),
  );
  await page.waitFor("document.querySelector('#summary').textContent.includes('10 hashed')");
  await page.evaluate(
    "[...document.querySelectorAll('.file')].find((f) => f.textContent.includes('invoice.pdf')).click()",
  );
  await page.hover(5, 5);
  await shot('files');
  await page.click('#view [data-value="dup"]');
  await page.hover(5, 5);
  await shot('duplicates');
} finally {
  await browser.close();
  await site.close();
  await rm(dir, { recursive: true, force: true });
}
