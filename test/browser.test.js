import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launch, findBrowser } from '../scripts/lib/cdp.js';
import { serve } from '../scripts/serve.js';

const skip = findBrowser() ? false : 'no Chromium based browser';
/** @type {any} */ let browser;
/** @type {any} */ let site;
/** @type {any} */ let page;
let dir = '';
const big = randomBytes(50 * 1024 * 1024);
const text = (/** @type {string} */ s) =>
  page.evaluate((/** @type {string} */ q) => document.querySelector(q)?.textContent, s);
before(async () => {
  if (skip) return;
  dir = await mkdtemp(path.join(tmpdir(), 'dw-files-'));
  [browser, site] = await Promise.all([launch(), serve()]);
  await Promise.all([
    writeFile(path.join(dir, 'a.txt'), 'same content'),
    writeFile(path.join(dir, 'b.txt'), 'same content'),
    writeFile(path.join(dir, 'c.txt'), 'other contents'),
    writeFile(path.join(dir, 'fake.pdf'), 'MZ\0\0program'),
    writeFile(path.join(dir, 'big.bin'), big),
  ]);
  page = await browser.newPage();
  await page.goto(site.url);
  await page.waitFor("document.querySelector('#view [aria-pressed=true]')");
});
after(async () => {
  await browser?.close();
  await site?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

test('hashes files, including one above the streaming threshold', { skip }, async () => {
  await page.setFiles(
    '#files',
    ['a.txt', 'b.txt', 'c.txt', 'fake.pdf', 'big.bin'].map((f) => path.join(dir, f)),
  );
  await page.waitFor("document.querySelector('#summary').textContent.includes('5 hashed')", 30000);
  await page.fill('#q', 'big');
  await page.click('.file');
  assert.equal(await text('#sha256'), createHash('sha256').update(big).digest('hex'));
  assert.equal(await text('#sha512'), createHash('sha512').update(big).digest('hex'));
  await page.fill('#verify', createHash('sha256').update(big).digest('hex').toUpperCase());
  assert.ok((await text('#side')).includes('Checksum matches'));
  await page.fill('#q', '');
});
test('finds duplicates and disguised files', { skip }, async () => {
  await page.click('#view [data-value="dup"]');
  assert.match(await text('.dup-head'), /2 identical files/);
  await page.click('#view [data-value="odd"]');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.file').length), 1);
  assert.match(await text('.file'), /fake\.pdf/);
});
test('no errors and no request leaves the page origin', { skip }, () => {
  assert.deepEqual(page.errors, []);
  assert.deepEqual(
    page.requests.filter((/** @type {string} */ u) => !u.startsWith(site.url) && !/^(data|blob):/.test(u)),
    [],
  );
});
