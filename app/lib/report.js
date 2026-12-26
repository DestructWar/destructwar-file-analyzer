/** Quote a CSV cell and neutralise spreadsheet formulas. @param {unknown} value */
export function cell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** @param {string[]} head @param {unknown[][]} rows */
export const csv = (head, rows) => `${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
/** Files with equal content, largest waste first. @template {{size:number, sha256:string|null}} T @param {T[]} items */
export function duplicateGroups(items) {
  /** @type {Map<string, T[]>} */ const map = new Map();
  for (const f of items)
    if (f.sha256 && f.size) {
      const k = `${f.size}:${f.sha256}`;
      const g = map.get(k);
      if (g) g.push(f);
      else map.set(k, [f]);
    }
  return [...map.values()]
    .filter((g) => g.length > 1)
    .sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1));
}
/** Coreutils compatible checksum list. @param {{path:string, sha256:string|null}[]} items */
export const sumFile = (items) =>
  items
    .filter((f) => f.sha256)
    .map((f) =>
      /[\\\n]/.test(f.path)
        ? `\\${f.sha256}  ${f.path.replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}`
        : `${f.sha256}  ${f.path}`,
    )
    .join('\n')
    .concat('\n');
