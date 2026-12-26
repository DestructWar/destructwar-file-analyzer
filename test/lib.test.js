import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { deflateSync, gzipSync } from 'node:zlib';
import { Sha256, Sha512 } from '../app/lib/sha2.js';
import { detect, mismatch, textEncoding, zipEntries, facts, entropy } from '../app/lib/detect.js';
import { csv, cell, duplicateGroups, sumFile } from '../app/lib/report.js';

const node = (/** @type {string} */ a, /** @type {Uint8Array} */ d) => createHash(a).update(d).digest('hex');
test('published test vectors', () => {
  const abc = new TextEncoder().encode('abc');
  assert.equal(new Sha256().update(abc).digest(), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(
    new Sha512().update(abc).digest(),
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  );
  assert.equal(new Sha256().digest(), node('sha256', new Uint8Array()));
});
test('every length around block boundaries matches Node', () => {
  for (let n = 0; n < 300; n++) {
    const d = randomBytes(n);
    assert.equal(new Sha256().update(d).digest(), node('sha256', d), `256/${n}`);
    assert.equal(new Sha512().update(d).digest(), node('sha512', d), `512/${n}`);
  }
});
test('random chunk sizes give the same digest', () => {
  const d = randomBytes(700_001);
  for (let r = 0; r < 5; r++) {
    const a = new Sha256();
    const b = new Sha512();
    for (let i = 0; i < d.length;) {
      const n = 1 + Math.floor(Math.random() * 60_000);
      a.update(d.subarray(i, i + n));
      b.update(d.subarray(i, i + n));
      i += n;
    }
    assert.equal(a.digest(), node('sha256', d));
    assert.equal(b.digest(), node('sha512', d));
  }
});
test('content decides the type', () => {
  const B = (/** @type {string} */ s) => new Uint8Array(Buffer.from(s, 'latin1'));
  /** @type {[Uint8Array, string][]} */ const cases = [
    [B('\x89PNG\r\n\x1a\n'), 'image/png'],
    [B('\xff\xd8\xff\xe0'), 'image/jpeg'],
    [B('RIFF\0\0\0\0WEBPVP8 '), 'image/webp'],
    [B('\0\0\0\x20ftypavif'), 'image/avif'],
    [B('\0\0\0\x20ftypisom'), 'video/mp4'],
    [B('%PDF-1.7'), 'application/pdf'],
    [B('MZ\x90\0'), 'application/vnd.microsoft.portable-executable'],
    [new Uint8Array(gzipSync('x')), 'application/gzip'],
    [B('<!DOCTYPE html><html>'), 'text/html'],
    [B('<?xml version="1.0"?><svg xmlns="x">'), 'image/svg+xml'],
    [B('<?xml version="1.0"?><a/>'), 'application/xml'],
    [B('{"a":1}'), 'application/json'],
    [B('[section]\nkey=1'), 'text/plain'],
    [B('hello'), 'text/plain'],
    [new Uint8Array(), 'application/x-empty'],
    [new Uint8Array([0, 1, 2, 3]), 'application/octet-stream'],
    [B('\xff\xfeh\0i\0'), 'text/plain'],
  ];
  for (const [b, mime] of cases) assert.equal(detect(b).mime, mime, mime);
  assert.match(detect(B('PK\x03\x04'), ['word/document.xml']).label, /Word/);
  assert.match(detect(B('PK\x03\x04'), ['META-INF/MANIFEST.MF']).label, /Java/);
});
test('mismatches are flagged without false alarms', () => {
  const exe = detect(new Uint8Array([0x4d, 0x5a, 0, 0]));
  const txt = detect(new Uint8Array([104, 105]));
  assert.equal(mismatch('invoice.pdf', exe), true);
  assert.equal(mismatch('notes.txt', exe), true);
  assert.equal(mismatch('setup.exe', exe), false);
  assert.equal(mismatch('a.weird', exe), false);
  assert.equal(mismatch('main.c', txt), false);
  assert.equal(mismatch('README', txt), false);
});
test('encodings and entropy', () => {
  assert.equal(textEncoding(Buffer.from('caf\u00e9')), 'UTF-8');
  assert.equal(textEncoding(Buffer.from('caf\u00e9').subarray(0, 4)), 'UTF-8');
  assert.equal(textEncoding(Buffer.from('caf\xe9 x y z', 'latin1')), 'Single byte (ANSI)');
  assert.equal(textEncoding(new Uint8Array([0])), null);
  assert.equal(entropy(new Uint8Array(100)), 0);
  assert.ok(entropy(randomBytes(65536)) > 7.9);
});
test('ZIP directory names are read from the end of the file', () => {
  const name = Buffer.from('xl/workbook.xml');
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0);
  c.writeUInt16LE(name.length, 28);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(1, 10);
  e.writeUInt32LE(46 + name.length, 12);
  assert.deepEqual(zipEntries(new Uint8Array(Buffer.concat([Buffer.alloc(9), c, name, e]))), {
    names: ['xl/workbook.xml'],
    total: 1,
  });
  assert.deepEqual(zipEntries(new Uint8Array(5)).names, []);
});
test('facts survive truncated and hostile headers', () => {
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'),
    Buffer.from('0000028000000168080600000000', 'hex'),
    deflateSync(''),
  ]);
  assert.deepEqual(facts(png, detect(png))[0], ['Dimensions', '640 x 360']);
  for (const s of [
    '89504e470d0a1a0a',
    'ffd8ffe0ffff',
    '4d5a',
    '4749463839610a',
    '5249464600000000574542505650385800',
    '4d5a'.padEnd(120, '0') + 'ffffffff',
  ]) {
    const b = new Uint8Array(Buffer.from(s, 'hex'));
    assert.doesNotThrow(() => facts(b, detect(b)));
  }
});
test('reports quote cells and defuse formulas', () => {
  assert.equal(cell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(cell('a,"b"'), '"a,""b"""');
  assert.equal(cell(-5), '-5');
  assert.equal(csv(['a'], [['x\ny']]), 'a\r\n"x\ny"\r\n');
  assert.equal(
    sumFile([
      { path: 'a b.txt', sha256: 'ff' },
      { path: 'x', sha256: null },
    ]),
    'ff  a b.txt\n',
  );
});
test('duplicates need equal size and hash', () => {
  const f = (/** @type {number} */ size, /** @type {string|null} */ sha256) => ({ size, sha256 });
  const g = duplicateGroups([
    f(5, 'a'),
    f(5, 'a'),
    f(9, 'b'),
    f(9, 'b'),
    f(9, 'b'),
    f(0, 'z'),
    f(0, 'z'),
    f(7, null),
    f(7, null),
  ]);
  assert.deepEqual(
    g.map((x) => x.length),
    [3, 2],
  );
});
