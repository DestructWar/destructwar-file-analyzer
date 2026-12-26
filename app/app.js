import {
  $,
  $$,
  h,
  fill,
  icon,
  toast,
  copy,
  download,
  group,
  bytes,
  int,
  dateTime,
  stamp,
  virtualList,
  dropFiles,
} from './ds/ds.js';
import { csv, duplicateGroups, sumFile } from './lib/report.js';

const AUTO_LIMIT = 2 * 1024 ** 3;
const FAMILY = {
  image: 'file-image',
  document: 'file-text',
  archive: 'file-archive',
  program: 'file-code',
  video: 'film',
  audio: 'music',
  font: 'file-text',
  data: 'database',
  text: 'file-text',
  other: 'file',
};
const state = { files: [], view: 'all', q: '', sort: 'path', dir: 1, selected: null, rows: [], groups: [] };
let nextId = 1;

/* Worker pool ----------------------------------------------------------- */
const pool = Array.from({ length: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)) }, () => ({
  worker: null,
  job: null,
}));
const queue = [];
function pump() {
  for (const slot of pool) {
    if (slot.job || !queue.length) continue;
    const job = queue.shift();
    if (job.item.gone) {
      pump();
      return;
    }
    if (!slot.worker) {
      slot.worker = new Worker('worker.js', { type: 'module' });
      slot.worker.onmessage = ({ data }) => {
        const j = slot.job;
        if (!j) return;
        if (data.progress != null) {
          j.item.progress = data.progress;
          paint();
          return;
        }
        slot.job = null;
        j.done(data);
        pump();
        paint();
      };
    }
    slot.job = job;
    slot.worker.postMessage({ id: job.item.id, op: job.op, file: job.item.file });
  }
}
const run = (item, op, done, first) => {
  queue[first ? 'unshift' : 'push']({ item, op, done });
  pump();
};
function hash(item, first) {
  if (item.sha256 || item.hashing || item.error) return;
  item.hashing = true;
  item.progress = 0;
  run(
    item,
    'hash',
    ({ done, error }) => {
      item.hashing = false;
      if (error) item.error = error;
      else Object.assign(item, done);
      schedule();
      if (state.selected === item) renderSide();
    },
    first,
  );
}

function add(list) {
  const known = new Set(state.files.map((f) => `${f.path}|${f.size}|${f.modified}`));
  const added = [];
  for (const file of list) {
    const path = file.relPath || file.webkitRelativePath || file.name;
    const key = `${path}|${file.size}|${file.lastModified}`;
    if (known.has(key)) continue;
    known.add(key);
    added.push({
      id: nextId++,
      file,
      path,
      name: file.name,
      size: file.size,
      modified: file.lastModified,
      type: null,
      facts: [],
      sha256: null,
      sha512: null,
      hashing: false,
      progress: 0,
      error: null,
    });
  }
  if (!added.length) {
    toast('Those files are already in the list', 'warn');
    return;
  }
  state.files.push(...added);
  $('#start').hidden = true;
  $('#main').hidden = false;
  for (const f of added)
    run(f, 'inspect', ({ done, error }) => {
      if (error) f.error = error;
      else Object.assign(f, done);
      schedule();
      if (state.selected === f) renderSide();
    });
  // Small sets are hashed right away. For large sets only possible duplicates are, until asked.
  const total = state.files.reduce((n, f) => n + f.size, 0);
  const bySize = Map.groupBy(state.files, (f) => f.size);
  for (const f of state.files) if (total <= AUTO_LIMIT || (f.size && bySize.get(f.size).length > 1)) hash(f);
  if (!state.selected) select(added[0]);
  refresh();
}
function clear() {
  for (const f of state.files) f.gone = true;
  queue.length = 0;
  for (const s of pool) {
    s.worker?.terminate();
    s.worker = null;
    s.job = null;
  }
  state.files = [];
  state.selected = null;
  $('#start').hidden = false;
  $('#main').hidden = true;
}

/* List ------------------------------------------------------------------ */
const list = virtualList($('#list'), {
  rowHeight: 52,
  render: (i) => {
    const r = state.rows[i];
    if (r.group)
      return h(
        'div.dup-head',
        null,
        icon('file-duplicate'),
        h('b', null, `${r.group.length} identical files`),
        `${bytes(r.group[0].size)} each, ${bytes(r.group[0].size * (r.group.length - 1))} could be freed`,
      );
    const dir = r.path.slice(0, -r.name.length);
    return h(
      'div.file',
      { role: 'option', 'aria-selected': String(state.selected === r), 'data-id': String(r.id) },
      h(
        'div.name',
        null,
        icon(FAMILY[r.type?.family] || 'file'),
        h('div', null, h('div.truncate', null, r.name), dir && h('small.truncate', null, dir)),
      ),
      h(
        'div.type',
        null,
        r.mismatch && icon('warning', 's'),
        h('span.truncate', null, r.error ? 'Could not read' : r.type?.label || 'Reading'),
      ),
      h('div.size.num', null, bytes(r.size)),
      r.sha256
        ? h('code.truncate', null, r.sha256.slice(0, 18))
        : r.hashing
          ? h('div.meter', null, h('i', { style: { width: `${Math.round(r.progress * 100)}%` } }))
          : h('span.muted.small', null, r.error ? '' : 'Not hashed'),
    );
  },
});
let timer = 0;
const schedule = () => {
  if (!timer)
    timer = setTimeout(() => {
      timer = 0;
      refresh(true);
    }, 120);
};
let painting = 0;
const paint = () => {
  if (!painting)
    painting = requestAnimationFrame(() => {
      painting = 0;
      list.refresh();
      foot();
    });
};
function refresh(keep) {
  state.groups = duplicateGroups(state.files);
  const q = state.q;
  const hit = (f) =>
    !q ||
    f.path.toLowerCase().includes(q) ||
    f.type?.label.toLowerCase().includes(q) ||
    f.type?.mime.includes(q) ||
    f.sha256?.startsWith(q) ||
    f.sha512?.startsWith(q);
  if (state.view === 'dup') state.rows = state.groups.filter((g) => g.some(hit)).flatMap((g) => [{ group: g }, ...g]);
  else {
    const key = { path: (f) => f.path.toLowerCase(), type: (f) => f.type?.label || '', size: (f) => f.size }[
      state.sort
    ];
    state.rows = state.files
      .filter((f) => hit(f) && (state.view !== 'odd' || f.mismatch))
      .map((f) => [key(f), f])
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].id - b[1].id) * state.dir)
      .map((x) => x[1]);
  }
  list.setCount(state.rows.length, keep);
  $('#list').hidden = !state.rows.length;
  $('#none').hidden = state.rows.length > 0;
  fill(
    $('#none'),
    state.view === 'dup'
      ? [
          h('h2', null, 'No duplicates found'),
          h('p', null, 'Files count as duplicates only when size and SHA-256 are identical.'),
        ]
      : state.view === 'odd'
        ? [
            h('h2', null, 'Every extension fits its content'),
            h('p', null, 'A mismatch means the content is a different format than the file name suggests.'),
          ]
        : h('h2', null, 'Nothing matches the filter'),
  );
  for (const b of $$('#cols button')) {
    if (b.dataset.sort === state.sort) b.setAttribute('aria-sort', state.dir > 0 ? 'ascending' : 'descending');
    else b.removeAttribute('aria-sort');
  }
  foot();
}
function foot() {
  const busy = state.files.filter((f) => f.hashing);
  const done = state.files.filter((f) => f.sha256).length;
  const waste = state.groups.reduce((n, g) => n + g[0].size * (g.length - 1), 0);
  $('#summary').textContent =
    `${int(state.files.length)} files, ${bytes(state.files.reduce((n, f) => n + f.size, 0))}, ${int(done)} hashed${waste ? `, ${bytes(waste)} in duplicates` : ''}`;
  $('#progress').hidden = !busy.length;
  if (busy.length) {
    const all = busy.length + done;
    $('#progress i').style.width = `${((done + busy.reduce((n, f) => n + f.progress, 0)) / all) * 100}%`;
  }
  $('#hash-all').hidden = !state.files.some((f) => !f.sha256 && !f.hashing && !f.error);
}

/* Details --------------------------------------------------------------- */
function hexdump(head) {
  const out = [];
  for (let i = 0; i < head.length; i += 16) {
    const row = [...head.subarray(i, i + 16)];
    out.push(
      h('i', null, i.toString(16).padStart(4, '0')),
      `  ${row
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ')
        .padEnd(47)}  ${row.map((b) => (b > 31 && b < 127 ? String.fromCharCode(b) : '.')).join('')}\n`,
    );
  }
  return out;
}
function renderSide() {
  const f = state.selected;
  if (!f) {
    fill($('#side'));
    return;
  }
  const verdict = h('p.small.muted', { role: 'status' }, 'Works with SHA-256 and SHA-512');
  const verify = h('input.input.mono', {
    id: 'verify',
    placeholder: 'Paste an expected checksum',
    'aria-label': 'Expected checksum',
    spellcheck: false,
    autocomplete: 'off',
    oninput: (e) => {
      const want = e.target.value.trim().split(/\s/)[0].toLowerCase();
      const ok = want && (want === f.sha256 || want === f.sha512);
      verdict.className = !want ? 'small muted' : ok ? 'tagline ok' : 'tagline bad';
      verdict.style.width = 'max-content';
      verdict.textContent = !want
        ? 'Works with SHA-256 and SHA-512'
        : ok
          ? 'Checksum matches'
          : 'Checksum does not match';
    },
  });
  const digest = (label, value) =>
    h(
      'div.digest',
      null,
      h(
        'div.row',
        null,
        h('span.label', null, label),
        value &&
          h('button.btn.sm.ghost', { onclick: () => copy(value, `${label} copied`) }, icon('copy', 's'), 'Copy'),
      ),
      h(
        'code',
        { id: label.toLowerCase().replace('-', '') },
        value || (f.hashing ? 'Calculating' : 'Not calculated yet'),
      ),
    );
  fill(
    $('#side'),
    h('div', null, h('h2', null, f.name), h('p.muted.small', null, f.type?.label || '')),
    f.error && h('div.note.bad', null, icon('close-circle'), f.error),
    f.mismatch &&
      h(
        'div.note.warn',
        null,
        icon('warning'),
        h(
          'span',
          null,
          `The content is a ${f.type.label}, but the name ends in .${f.name.split('.').pop()}. Be careful before opening it.`,
        ),
      ),
    !f.sha256 &&
      !f.hashing &&
      !f.error &&
      h(
        'button.btn.primary',
        {
          id: 'hash-one',
          onclick: () => {
            hash(f, true);
            renderSide();
            refresh(true);
          },
        },
        icon('hash'),
        'Calculate checksums',
      ),
    digest('SHA-256', f.sha256),
    digest('SHA-512', f.sha512),
    f.sha256 && h('div.field', null, h('span', null, 'Verify'), verify, verdict),
    h(
      'dl.facts',
      null,
      [
        ['MIME type', f.type?.mime],
        ['Size', `${bytes(f.size)} (${int(f.size)} bytes)`],
        ['Modified', dateTime(f.modified)],
        ...f.facts,
      ]
        .filter(([, v]) => v)
        .flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)]),
    ),
    f.head?.length > 0 &&
      h('div.field', null, h('span', null, 'First bytes'), h('div.hex', { tabindex: '0' }, hexdump(f.head))),
  );
}
function select(f) {
  state.selected = f;
  renderSide();
  list.refresh();
}
$('#list').addEventListener('click', (e) => {
  const el = e.target.closest('.file');
  if (el) select(state.files.find((f) => f.id === Number(el.dataset.id)));
});
$('#list').addEventListener('keydown', (e) => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  let i = state.rows.indexOf(state.selected);
  do i += d;
  while (state.rows[i]?.group);
  if (state.rows[i]) {
    select(state.rows[i]);
    list.scrollTo(i);
  }
});

/* Export ---------------------------------------------------------------- */
$('#export').addEventListener('click', () => {
  const rows = () =>
    state.files.map((f) => ({
      path: f.path,
      size: f.size,
      modified: new Date(f.modified).toISOString(),
      mime: f.type?.mime || '',
      type: f.type?.label || '',
      extensionMismatch: Boolean(f.mismatch),
      sha256: f.sha256,
      sha512: f.sha512,
    }));
  const dialog = h(
    'dialog',
    { 'aria-label': 'Export' },
    h(
      'div.body',
      null,
      h('h2', null, 'Export results'),
      h('p', null, 'The report contains file names and folders relative to what you added.'),
      [
        [
          'csv',
          'CSV table',
          'table',
          () => {
            const r = rows();
            download(`files-${stamp()}.csv`, csv(Object.keys(r[0]), r.map(Object.values)), 'text/csv');
          },
        ],
        [
          'json',
          'JSON report',
          'file-code',
          () =>
            download(
              `files-${stamp()}.json`,
              JSON.stringify(
                {
                  files: rows(),
                  duplicates: state.groups.map((g) => ({
                    sha256: g[0].sha256,
                    size: g[0].size,
                    paths: g.map((f) => f.path),
                  })),
                },
                null,
                2,
              ),
              'application/json',
            ),
        ],
        ['sums', 'SHA256SUMS file', 'hash', () => download('SHA256SUMS', sumFile(state.files), 'text/plain')],
      ].map(([id, label, ic, fn]) =>
        h(
          'button.btn',
          {
            'data-export': id,
            onclick: () => {
              fn();
              dialog.close();
            },
          },
          icon(ic),
          label,
        ),
      ),
    ),
    h('footer', null, h('button.btn', { onclick: () => dialog.close() }, 'Close')),
  );
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
});

for (const id of ['#pick', '#pick-2']) $(id).addEventListener('click', () => $('#files').click());
$('#pick-folder').addEventListener('click', () => $('#folder').click());
for (const id of ['#files', '#folder'])
  $(id).addEventListener('change', (e) => {
    const picked = [...e.target.files];
    e.target.value = '';
    if (picked.length) add(picked);
  });
dropFiles($('#drop'), add);
dropFiles($('#main'), add);
for (const t of ['dragover', 'drop']) window.addEventListener(t, (e) => e.preventDefault());
$('#hash-all').addEventListener('click', () => {
  for (const f of state.files) hash(f);
  refresh(true);
});
$('#clear').addEventListener('click', clear);
$('#q').addEventListener('input', (e) => {
  state.q = e.target.value.trim().toLowerCase();
  refresh();
});
$('#cols').addEventListener('click', (e) => {
  const k = e.target.dataset?.sort;
  if (!k) return;
  state.dir = state.sort === k ? -state.dir : k === 'size' ? -1 : 1;
  state.sort = k;
  refresh();
});
group($('#view'), 'aria-pressed', (v) => {
  state.view = v;
  refresh();
})('all', true);
