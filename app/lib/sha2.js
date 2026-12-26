// Incremental SHA-256 and SHA-512 (FIPS 180-4). WebCrypto needs the whole file in memory; this does not.

/** First 64 bits of the fractional parts of the roots of the first 80 primes, derived instead of typed in. */
function constants() {
  /** @type {number[]} */
  const primes = [];
  for (let n = 2; primes.length < 80; n++) if (primes.every((p) => n % p)) primes.push(n);
  const root = (/** @type {number} */ p, /** @type {bigint} */ k) => {
    // floor(p^(1/k) * 2^64) mod 2^64
    const target = BigInt(p) << (64n * k);
    let lo = 0n;
    let hi = 1n << 70n;
    while (hi - lo > 1n) {
      const mid = (lo + hi) >> 1n;
      if (mid ** k <= target) lo = mid;
      else hi = mid;
    }
    return lo & 0xffffffffffffffffn;
  };
  return { k: primes.map((p) => root(p, 3n)), h: primes.slice(0, 8).map((p) => root(p, 2n)) };
}
const { k, h } = constants();
const K256 = Int32Array.from(k.slice(0, 64), (v) => Number(v >> 32n));
const KH = Int32Array.from(k, (v) => Number(v >> 32n));
const KL = Int32Array.from(k, (v) => Number(v & 0xffffffffn));
const H = h.map((v) => [Number(v >> 32n) | 0, Number(v & 0xffffffffn) | 0]);
const toHex = (/** @type {Int32Array} */ words) =>
  Array.from(words, (w) => (w >>> 0).toString(16).padStart(8, '0')).join('');

class Block {
  /** @param {number} size */
  constructor(size) {
    this.size = size;
    this.tail = new Uint8Array(size);
    this.used = 0;
    this.total = 0;
  }
  /** @param {Uint8Array} data @param {number} at */
  compress(data, at) {
    void data;
    void at;
  }
  /** @param {Uint8Array} data */
  update(data) {
    this.total += data.length;
    let i = 0;
    if (this.used) {
      const n = Math.min(this.size - this.used, data.length);
      this.tail.set(data.subarray(0, n), this.used);
      this.used += n;
      i = n;
      if (this.used < this.size) return this;
      this.compress(this.tail, 0);
      this.used = 0;
    }
    for (; i + this.size <= data.length; i += this.size) this.compress(data, i);
    if (i < data.length) {
      this.tail.set(data.subarray(i));
      this.used = data.length - i;
    }
    return this;
  }
  finish() {
    const pad = this.size / 8;
    const bits = this.total * 8;
    const end = new Uint8Array(this.used + 1 + pad > this.size ? this.size * 2 : this.size);
    end.set(this.tail.subarray(0, this.used));
    end[this.used] = 0x80;
    const v = new DataView(end.buffer);
    v.setUint32(end.length - 8, Math.floor(bits / 2 ** 32));
    v.setUint32(end.length - 4, bits >>> 0);
    for (let i = 0; i < end.length; i += this.size) this.compress(end, i);
  }
}

export class Sha256 extends Block {
  constructor() {
    super(64);
    this.s = Int32Array.from(H, (x) => x[0]);
    this.w = new Int32Array(64);
  }
  /** @param {Uint8Array} p @param {number} at */
  compress(p, at) {
    const { w, s } = this;
    for (let i = 0; i < 16; i++, at += 4) w[i] = (p[at] << 24) | (p[at + 1] << 16) | (p[at + 2] << 8) | p[at + 3];
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15];
      const y = w[i - 2];
      w[i] =
        (w[i - 16] +
          w[i - 7] +
          (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) +
          (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) |
        0;
    }
    let a = s[0],
      b = s[1],
      c = s[2],
      d = s[3],
      e = s[4],
      f = s[5],
      g = s[6],
      hh = s[7];
    for (let i = 0; i < 64; i++) {
      const t1 =
        (hh +
          (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) +
          ((e & f) ^ (~e & g)) +
          K256[i] +
          w[i]) |
        0;
      const t2 =
        ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) +
          ((a & b) ^ (a & c) ^ (b & c))) |
        0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) | 0;
    }
    s[0] += a;
    s[1] += b;
    s[2] += c;
    s[3] += d;
    s[4] += e;
    s[5] += f;
    s[6] += g;
    s[7] += hh;
  }
  digest() {
    this.finish();
    return toHex(this.s);
  }
}

export class Sha512 extends Block {
  constructor() {
    super(128);
    this.s = Int32Array.from(H.flat());
    this.wh = new Int32Array(80);
    this.wl = new Int32Array(80);
  }
  /** @param {Uint8Array} p @param {number} at */
  compress(p, at) {
    const { wh, wl, s } = this;
    for (let i = 0; i < 16; i++, at += 8) {
      wh[i] = (p[at] << 24) | (p[at + 1] << 16) | (p[at + 2] << 8) | p[at + 3];
      wl[i] = (p[at + 4] << 24) | (p[at + 5] << 16) | (p[at + 6] << 8) | p[at + 7];
    }
    for (let i = 16; i < 80; i++) {
      const xh = wh[i - 15],
        xl = wl[i - 15],
        yh = wh[i - 2],
        yl = wl[i - 2];
      const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
      const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
      const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yl >>> 29) | (yh << 3)) ^ (yh >>> 6);
      const s1l = ((yl >>> 19) | (yh << 13)) ^ ((yh >>> 29) | (yl << 3)) ^ ((yl >>> 6) | (yh << 26));
      const lo = (wl[i - 16] >>> 0) + (s0l >>> 0) + (wl[i - 7] >>> 0) + (s1l >>> 0);
      wl[i] = lo;
      wh[i] = wh[i - 16] + s0h + wh[i - 7] + s1h + ((lo / 4294967296) | 0);
    }
    let ah = s[0],
      al = s[1],
      bh = s[2],
      bl = s[3],
      ch = s[4],
      cl = s[5],
      dh = s[6],
      dl = s[7],
      eh = s[8],
      el = s[9],
      fh = s[10],
      fl = s[11],
      gh = s[12],
      gl = s[13],
      hh = s[14],
      hl = s[15];
    for (let i = 0; i < 80; i++) {
      const S1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
      const S1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
      let lo = (hl >>> 0) + (S1l >>> 0) + (((el & fl) ^ (~el & gl)) >>> 0) + (KL[i] >>> 0) + (wl[i] >>> 0);
      const t1l = lo | 0;
      const t1h = (hh + S1h + ((eh & fh) ^ (~eh & gh)) + KH[i] + wh[i] + ((lo / 4294967296) | 0)) | 0;
      const S0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
      const S0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
      lo = (S0l >>> 0) + (((al & bl) ^ (al & cl) ^ (bl & cl)) >>> 0);
      const t2l = lo | 0;
      const t2h = (S0h + ((ah & bh) ^ (ah & ch) ^ (bh & ch)) + ((lo / 4294967296) | 0)) | 0;
      hh = gh;
      hl = gl;
      gh = fh;
      gl = fl;
      fh = eh;
      fl = el;
      lo = (dl >>> 0) + (t1l >>> 0);
      el = lo | 0;
      eh = (dh + t1h + ((lo / 4294967296) | 0)) | 0;
      dh = ch;
      dl = cl;
      ch = bh;
      cl = bl;
      bh = ah;
      bl = al;
      lo = (t1l >>> 0) + (t2l >>> 0);
      al = lo | 0;
      ah = (t1h + t2h + ((lo / 4294967296) | 0)) | 0;
    }
    const v = [ah, al, bh, bl, ch, cl, dh, dl, eh, el, fh, fl, gh, gl, hh, hl];
    for (let i = 0; i < 16; i += 2) {
      const lo = (s[i + 1] >>> 0) + (v[i + 1] >>> 0);
      s[i + 1] = lo;
      s[i] = s[i] + v[i] + ((lo / 4294967296) | 0);
    }
  }
  digest() {
    this.finish();
    return toHex(this.s);
  }
}
