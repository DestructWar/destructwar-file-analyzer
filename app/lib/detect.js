// File type detection from content. The extension is only used to report a mismatch.
/** @typedef {{mime:string, label:string, ext:string[], family:string}} Type */
/** @type {Record<string, [string, string, string, string]>} id: mime, label, extensions, family */
const TYPES = {
  png: ['image/png', 'PNG image', 'png apng', 'image'],
  jpg: ['image/jpeg', 'JPEG image', 'jpg jpeg jfif jpe', 'image'],
  gif: ['image/gif', 'GIF image', 'gif', 'image'],
  webp: ['image/webp', 'WebP image', 'webp', 'image'],
  bmp: ['image/bmp', 'Bitmap image', 'bmp dib', 'image'],
  tiff: ['image/tiff', 'TIFF image', 'tif tiff dng nef cr2 arw', 'image'],
  ico: ['image/x-icon', 'Icon', 'ico', 'image'],
  avif: ['image/avif', 'AVIF image', 'avif', 'image'],
  heic: ['image/heic', 'HEIC image', 'heic heif', 'image'],
  psd: ['image/vnd.adobe.photoshop', 'Photoshop document', 'psd psb', 'image'],
  svg: ['image/svg+xml', 'SVG image', 'svg', 'image'],
  pdf: ['application/pdf', 'PDF document', 'pdf ai', 'document'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'Word document',
    'docx docm dotx',
    'document',
  ],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Excel workbook',
    'xlsx xlsm xltx',
    'document',
  ],
  pptx: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'PowerPoint presentation',
    'pptx pptm potx',
    'document',
  ],
  odt: ['application/vnd.oasis.opendocument.text', 'OpenDocument text', 'odt', 'document'],
  ods: ['application/vnd.oasis.opendocument.spreadsheet', 'OpenDocument spreadsheet', 'ods', 'document'],
  odp: ['application/vnd.oasis.opendocument.presentation', 'OpenDocument presentation', 'odp', 'document'],
  epub: ['application/epub+zip', 'EPUB book', 'epub', 'document'],
  ole: ['application/x-ole-storage', 'Legacy Office or OLE file', 'doc xls ppt msi msg', 'document'],
  rtf: ['application/rtf', 'Rich text', 'rtf doc', 'document'],
  zip: ['application/zip', 'ZIP archive', 'zip cbz whl nupkg vsix xpi crx ipa', 'archive'],
  jar: ['application/java-archive', 'Java archive', 'jar war ear', 'archive'],
  apk: ['application/vnd.android.package-archive', 'Android package', 'apk', 'program'],
  gzip: ['application/gzip', 'Gzip archive', 'gz tgz svgz', 'archive'],
  '7z': ['application/x-7z-compressed', '7-Zip archive', '7z', 'archive'],
  rar: ['application/vnd.rar', 'RAR archive', 'rar cbr', 'archive'],
  xz: ['application/x-xz', 'XZ archive', 'xz txz', 'archive'],
  bz2: ['application/x-bzip2', 'Bzip2 archive', 'bz2 tbz2', 'archive'],
  zstd: ['application/zstd', 'Zstandard archive', 'zst', 'archive'],
  tar: ['application/x-tar', 'TAR archive', 'tar', 'archive'],
  cab: ['application/vnd.ms-cab-compressed', 'Cabinet archive', 'cab', 'archive'],
  iso: ['application/x-iso9660-image', 'ISO disc image', 'iso', 'archive'],
  exe: [
    'application/vnd.microsoft.portable-executable',
    'Windows program',
    'exe dll sys scr ocx cpl efi mui node pyd',
    'program',
  ],
  elf: ['application/x-elf', 'ELF binary', 'elf so o bin', 'program'],
  macho: ['application/x-mach-binary', 'Mach-O binary', 'dylib', 'program'],
  class: ['application/java-vm', 'Java class', 'class', 'program'],
  wasm: ['application/wasm', 'WebAssembly module', 'wasm', 'program'],
  lnk: ['application/x-ms-shortcut', 'Windows shortcut', 'lnk', 'program'],
  script: ['text/x-shellscript', 'Script', 'sh bash py pl rb js mjs', 'program'],
  mp4: ['video/mp4', 'MP4 video', 'mp4 m4v m4p', 'video'],
  mov: ['video/quicktime', 'QuickTime video', 'mov qt', 'video'],
  m4a: ['audio/mp4', 'MPEG-4 audio', 'm4a m4b', 'audio'],
  mkv: ['video/x-matroska', 'Matroska or WebM video', 'mkv webm mka', 'video'],
  avi: ['video/x-msvideo', 'AVI video', 'avi', 'video'],
  mp3: ['audio/mpeg', 'MP3 audio', 'mp3', 'audio'],
  flac: ['audio/flac', 'FLAC audio', 'flac', 'audio'],
  wav: ['audio/wav', 'WAV audio', 'wav', 'audio'],
  ogg: ['audio/ogg', 'Ogg media', 'ogg oga ogv opus', 'audio'],
  midi: ['audio/midi', 'MIDI', 'mid midi', 'audio'],
  woff: ['font/woff', 'WOFF font', 'woff', 'font'],
  woff2: ['font/woff2', 'WOFF2 font', 'woff2', 'font'],
  ttf: ['font/ttf', 'TrueType font', 'ttf ttc', 'font'],
  otf: ['font/otf', 'OpenType font', 'otf', 'font'],
  sqlite: ['application/vnd.sqlite3', 'SQLite database', 'sqlite sqlite3 db db3', 'data'],
  html: ['text/html', 'HTML document', 'html htm xhtml', 'text'],
  xml: ['application/xml', 'XML document', 'xml xsd xsl xaml csproj plist config resx rss kml gpx', 'text'],
  json: ['application/json', 'JSON document', 'json map geojson webmanifest ipynb', 'text'],
  text: ['text/plain', 'Text', '', 'text'],
  empty: ['application/x-empty', 'Empty file', '', 'other'],
  binary: ['application/octet-stream', 'Unknown binary data', '', 'other'],
};
/** @param {string} id @returns {Type} */
const type = (id) => {
  const [mime, label, ext, family] = TYPES[id];
  return { mime, label, ext: ext ? ext.split(' ') : [], family };
};
/** @type {[string, number, string][]} signature, offset, id */
const MAGIC = [
  ['89504e470d0a1a0a', 0, 'png'],
  ['ffd8ff', 0, 'jpg'],
  ['474946383761', 0, 'gif'],
  ['474946383961', 0, 'gif'],
  ['25504446', 0, 'pdf'],
  ['504b0304', 0, 'zip'],
  ['504b0506', 0, 'zip'],
  ['1f8b08', 0, 'gzip'],
  ['377abcaf271c', 0, '7z'],
  ['526172211a07', 0, 'rar'],
  ['fd377a585a00', 0, 'xz'],
  ['425a68', 0, 'bz2'],
  ['28b52ffd', 0, 'zstd'],
  ['4d534346', 0, 'cab'],
  ['49492a00', 0, 'tiff'],
  ['4d4d002a', 0, 'tiff'],
  ['38425053', 0, 'psd'],
  ['d0cf11e0a1b11ae1', 0, 'ole'],
  ['7b5c727466', 0, 'rtf'],
  ['7f454c46', 0, 'elf'],
  ['cafebabe', 0, 'class'],
  ['cffaedfe', 0, 'macho'],
  ['cefaedfe', 0, 'macho'],
  ['0061736d', 0, 'wasm'],
  ['4c000000011402', 0, 'lnk'],
  ['1a45dfa3', 0, 'mkv'],
  ['494433', 0, 'mp3'],
  ['664c6143', 0, 'flac'],
  ['4f676753', 0, 'ogg'],
  ['4d546864', 0, 'midi'],
  ['774f4646', 0, 'woff'],
  ['774f4632', 0, 'woff2'],
  ['4f54544f', 0, 'otf'],
  ['0001000000', 0, 'ttf'],
  ['74746366', 0, 'ttf'],
  ['53514c69746520666f726d61742033', 0, 'sqlite'],
  ['7573746172', 257, 'tar'],
  ['00000100', 0, 'ico'],
  ['2321', 0, 'script'],
];
const COMPILED = MAGIC.map(([hex, at, id]) => ({
  sig: Uint8Array.from(/** @type {string[]} */ (hex.match(/../g)), (x) => parseInt(x, 16)),
  at,
  id,
}));
const ascii = (/** @type {Uint8Array} */ b, /** @type {number} */ at, /** @type {number} */ n) =>
  String.fromCharCode(...b.subarray(at, at + n));

/** Recognise text and its encoding. @param {Uint8Array} b start of the file */
export function textEncoding(b) {
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return 'UTF-8 with BOM';
  if (b[0] === 0xff && b[1] === 0xfe) return 'UTF-16 LE';
  if (b[0] === 0xfe && b[1] === 0xff) return 'UTF-16 BE';
  let high = false;
  for (const x of b) {
    if (x < 9 || (x > 13 && x < 32 && x !== 27)) return null;
    if (x > 126) high = true;
  }
  if (!high) return 'ASCII';
  for (let cut = 0; cut < 4; cut++)
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, b.length - cut));
      return 'UTF-8';
    } catch {
      /* the sample may end inside a character */
    }
  return 'Single byte (ANSI)';
}
/** @param {Uint8Array} b first bytes of the file @param {string[]} [entries] archive entry names @returns {Type} */
export function detect(b, entries = []) {
  if (!b.length) return type('empty');
  if (b[0] === 0x4d && b[1] === 0x5a) return type('exe');
  if (ascii(b, 0, 4) === 'RIFF') {
    const k = ascii(b, 8, 4);
    if (k === 'WEBP') return type('webp');
    if (k === 'WAVE') return type('wav');
    if (k === 'AVI ') return type('avi');
  }
  if (ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    return type(
      /^avi[fs]/.test(brand)
        ? 'avif'
        : /^(hei|hev|mif)/.test(brand)
          ? 'heic'
          : brand === 'qt  '
            ? 'mov'
            : /^M4[AB]/.test(brand)
              ? 'm4a'
              : 'mp4',
    );
  }
  if (ascii(b, 0, 2) === 'BM' && b.length > 14 && new DataView(b.buffer, b.byteOffset).getUint32(6, true) === 0)
    return type('bmp');
  for (const { sig, at, id } of COMPILED) {
    if (b.length < at + sig.length || !sig.every((x, i) => b[at + i] === x)) continue;
    if (id === 'zip') {
      const has = (/** @type {RegExp} */ re) => entries.some((n) => re.test(n));
      if (has(/^word\//)) return type('docx');
      if (has(/^xl\//)) return type('xlsx');
      if (has(/^ppt\//)) return type('pptx');
      if (has(/^AndroidManifest\.xml$/)) return type('apk');
      if (has(/^META-INF\/MANIFEST\.MF$/)) return type('jar');
      const m = /mimetype(application\/[\w.+-]+)/.exec(ascii(b, 0, Math.min(b.length, 160)))?.[1] ?? '';
      for (const k of ['epub', 'odt', 'ods', 'odp']) if (m.startsWith(TYPES[k][0])) return type(k);
    }
    return type(id);
  }
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && ((b[1] >> 1) & 3) === 1 && b[2] >> 4 !== 15) return type('mp3');
  const enc = textEncoding(b);
  if (!enc) return type('binary');
  const s = new TextDecoder(
    enc.startsWith('UTF-16 LE') ? 'utf-16le' : enc.startsWith('UTF-16 BE') ? 'utf-16be' : 'utf-8',
  )
    .decode(b.subarray(0, 1024))
    .trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(s)) return type('svg');
  if (/^(<!doctype html|<html)/i.test(s)) return type('html');
  if (/^<\?xml/i.test(s)) return type('xml');
  if (/^[{[]\s*(["{[\]}]|-?\d|true|false|null)/.test(s)) return type('json');
  return type('text');
}
/** Does the extension fit the content? Unknown extensions and plain text never raise a warning. @param {string} name @param {Type} t */
export function mismatch(name, t) {
  const ext = /\.([^.\\/]+)$/.exec(name)?.[1]?.toLowerCase();
  if (!ext || !t.ext.length || t.ext.includes(ext)) return false;
  const known = Object.values(TYPES).some(([, , list]) => list.split(' ').includes(ext));
  return known || (t.family === 'program' && /^(txt|csv|log|md)$/.test(ext));
}
/** Names stored in a ZIP central directory. @param {Uint8Array} tail end of the file */
export function zipEntries(tail) {
  const v = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
  /** @type {string[]} */
  const names = [];
  for (let e = tail.length - 22; e >= 0; e--) {
    if (v.getUint32(e, true) !== 0x06054b50) continue;
    const total = v.getUint16(e + 10, true);
    let at = e - v.getUint32(e + 12, true);
    if (at < 0) return { names, total };
    while (at + 46 <= e && v.getUint32(at, true) === 0x02014b50 && names.length < 20000) {
      const n = v.getUint16(at + 28, true);
      names.push(new TextDecoder().decode(tail.subarray(at + 46, at + 46 + n)));
      at += 46 + n + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return { names, total };
  }
  return { names, total: 0 };
}
/** Shannon entropy in bits per byte. @param {Uint8Array} b */
export function entropy(b) {
  const n = new Uint32Array(256);
  for (const x of b) n[x]++;
  let e = 0;
  for (const c of n)
    if (c) {
      const p = c / b.length;
      e -= p * Math.log2(p);
    }
  return e;
}
/** Facts that can be read from the first bytes. @param {Uint8Array} b @param {Type} t @returns {[string,string][]} */
export function facts(b, t) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  /** @type {[string,string][]} */
  const out = [];
  const size = (/** @type {number} */ w, /** @type {number} */ h) => {
    if (w > 0 && h > 0) out.push(['Dimensions', `${w} x ${h}`]);
  };
  try {
    if (t.mime === 'image/png') {
      size(v.getUint32(16), v.getUint32(20));
      out.push(
        ['Bit depth', String(b[24])],
        [
          'Color',
          ['Grayscale', '', 'RGB', 'Palette', 'Grayscale with alpha', '', 'RGB with alpha'][b[25]] ?? 'Unknown',
        ],
      );
    } else if (t.mime === 'image/gif') size(v.getUint16(6, true), v.getUint16(8, true));
    else if (t.mime === 'image/bmp') size(v.getInt32(18, true), Math.abs(v.getInt32(22, true)));
    else if (t.mime === 'image/webp') {
      const k = ascii(b, 12, 4);
      if (k === 'VP8X') size(1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16)));
      else if (k === 'VP8L') {
        const x = v.getUint32(21, true);
        size((x & 0x3fff) + 1, ((x >> 14) & 0x3fff) + 1);
      } else size(v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff);
    } else if (t.mime === 'image/jpeg') {
      for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
        const m = b[i + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          size(v.getUint16(i + 7), v.getUint16(i + 5));
          out.push(['Encoding', m === 0xc2 ? 'Progressive' : 'Baseline']);
          break;
        }
        i += 2 + v.getUint16(i + 2);
      }
    } else if (t.mime === 'application/pdf')
      out.push(['PDF version', /%PDF-(\d\.\d)/.exec(ascii(b, 0, 16))?.[1] ?? 'Unknown']);
    else if (t.label === 'Windows program') {
      const pe = v.getUint32(60, true);
      if (v.getUint32(pe, true) === 0x4550) {
        const m = v.getUint16(pe + 4, true);
        const sub = v.getUint16(pe + 92, true);
        out.push(
          [
            'Architecture',
            /** @type {any} */ ({ 0x14c: 'x86', 0x8664: 'x64', 0xaa64: 'ARM64' })[m] ?? `0x${m.toString(16)}`,
          ],
          [
            'Kind',
            v.getUint16(pe + 22, true) & 0x2000
              ? 'Library'
              : sub === 3
                ? 'Console program'
                : sub === 1
                  ? 'Driver'
                  : 'Desktop program',
          ],
          [
            'Signature data',
            v.getUint32(pe + 24 + (v.getUint16(pe + 24, true) === 0x20b ? 144 : 128) + 4, true)
              ? 'Present, not verified'
              : 'None',
          ],
        );
      }
    } else if (t.mime === 'audio/wav')
      out.push(['Channels', String(v.getUint16(22, true))], ['Sample rate', `${v.getUint32(24, true)} Hz`]);
    else if (t.family === 'text' || t.mime === 'image/svg+xml')
      out.push(
        ['Encoding', textEncoding(b) ?? 'Unknown'],
        [
          'Line endings',
          /\r\n/.test(ascii(b, 0, Math.min(4096, b.length)))
            ? 'CRLF'
            : /\n/.test(ascii(b, 0, Math.min(4096, b.length)))
              ? 'LF'
              : 'None found',
        ],
      );
  } catch (e) {
    if (!(e instanceof RangeError)) throw e;
  }
  return out;
}
