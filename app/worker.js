import { Sha256, Sha512 } from './lib/sha2.js';
import { detect, facts, zipEntries, entropy, mismatch } from './lib/detect.js';

const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const SMALL = 48 * 1024 * 1024;
const CHUNK = 4 * 1024 * 1024;

async function inspect(file) {
  const head = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  let entries = { names: [], total: 0 };
  if (head[0] === 0x50 && head[1] === 0x4b)
    entries = zipEntries(new Uint8Array(await file.slice(Math.max(0, file.size - 1048576)).arrayBuffer()));
  const type = detect(head, entries.names);
  const list = facts(head, type);
  if (entries.total) list.push(['Archive entries', String(entries.total)]);
  if (head.length >= 256) list.push(['Entropy of first 64 KB', `${entropy(head).toFixed(2)} bits per byte`]);
  return { type, facts: list, head: head.slice(0, 256), mismatch: mismatch(file.name, type) };
}
async function hash(file, id) {
  if (file.size <= SMALL) {
    const data = await file.arrayBuffer();
    const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', data), crypto.subtle.digest('SHA-512', data)]);
    return { sha256: hex(a), sha512: hex(b) };
  }
  const a = new Sha256();
  const b = new Sha512();
  let last = 0;
  for (let at = 0; at < file.size; at += CHUNK) {
    const part = new Uint8Array(await file.slice(at, at + CHUNK).arrayBuffer());
    a.update(part);
    b.update(part);
    if (performance.now() - last > 120) {
      last = performance.now();
      self.postMessage({ id, progress: Math.min(1, (at + CHUNK) / file.size) });
    }
  }
  return { sha256: a.digest(), sha512: b.digest() };
}
self.onmessage = async ({ data: { id, op, file } }) => {
  try {
    self.postMessage({ id, done: op === 'hash' ? await hash(file, id) : await inspect(file) });
  } catch (e) {
    self.postMessage({
      id,
      error:
        e.name === 'NotReadableError' || e.name === 'NotFoundError'
          ? 'The file changed or cannot be read'
          : e.message,
    });
  }
};
