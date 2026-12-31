// Same or not the same? Two recordings of the untouched app show what changes by itself. Everything else has to stay put.
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const ANY = '$any';
const TEXT = '$text';
const MAYBE = '$maybe';
const cut = (text) => text.split(/(\s+|[^\w-]+)/);

// Values that are different by nature, replaced before anything is compared. Dates far from now stay as they are: a due date is behaviour.
export function scrub(value, places = []) {
  if (Array.isArray(value)) return value.map((v) => scrub(v, places));
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v, places)]));
  const near = (ms) => Math.abs(ms - Date.now()) < 10 * 60_000;
  if (typeof value === 'number') return near(value) || near(value * 1000) ? '<now>' : value;
  if (typeof value !== 'string') return value;
  let text = value;
  for (const [from, to] of places) if (from) text = text.replaceAll(from, to);
  return text
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?/g, (hit) => (near(Date.parse(/Z|[+-]\d\d:?\d\d$/.test(hit) ? hit : hit.replace(' ', 'T') + 'Z')) ? '<now>' : hit))
    .replace(/\b\w{3}, \d\d \w{3} \d{4} \d\d:\d\d:\d\d GMT\b/g, (hit) => (near(Date.parse(hit)) ? '<now>' : hit))
    .replace(/\b1\d{12}\b/g, (hit) => (near(Number(hit)) ? '<now>' : hit));
}

export function mask(a, b) {
  if (kind(a) !== kind(b)) return { [ANY]: 'value' };
  if (Array.isArray(a)) return a.length === b.length ? a.map((v, i) => mask(v, b[i])) : { [ANY]: 'array' };
  if (isObject(a)) return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, k in a && k in b ? mask(a[k], b[k]) : { [MAYBE]: true }]));
  if (a === b) return a;
  if (typeof a !== 'string') return { [ANY]: kind(a) };
  const [x, y] = [cut(a), cut(b)];
  if (x.length !== y.length) return { [ANY]: 'string' };
  return { [TEXT]: x.map((part, i) => (part === y[i] ? part : null)) };
}

export function countMasks(v) {
  if (Array.isArray(v)) return v.reduce((n, x) => n + countMasks(x), 0);
  if (!isObject(v)) return 0;
  if (ANY in v || MAYBE in v || TEXT in v) return 1;
  return Object.values(v).reduce((n, x) => n + countMasks(x), 0);
}

const show = (v) => { const text = v === undefined ? 'nothing' : typeof v === 'string' ? v : JSON.stringify(v); return text.length > 160 ? text.slice(0, 157) + '...' : text; };
// For long text, show where it parts ways and not the first 160 letters of both.
function around(was, now) {
  if (typeof was !== 'string' || typeof now !== 'string' || (was.length < 160 && now.length < 160)) return [show(was), show(now)];
  let i = 0;
  while (i < was.length && was[i] === now[i]) i++;
  const from = Math.max(0, i - 30);
  return [was, now].map((t) => (from ? '...' : '') + t.slice(from, from + 120).replace(/\n/g, '\\n') + (t.length > from + 120 ? '...' : ''));
}

export function diff(want, got, where = '') {
  if (isObject(want)) {
    if (MAYBE in want) return [];
    if (ANY in want) return want[ANY] === 'value' || kind(got) === want[ANY] ? [] : [{ where, was: `some ${want[ANY]}`, now: show(got) }];
    if (TEXT in want) {
      const parts = typeof got === 'string' ? cut(got) : [];
      const same = parts.length === want[TEXT].length && want[TEXT].every((p, i) => p === null || p === parts[i]);
      return same ? [] : [{ where, was: show(want[TEXT].map((p) => p ?? '*').join('')), now: show(got) }];
    }
    if (!isObject(got)) return [{ where, was: show(want), now: show(got) }];
    return [...new Set([...Object.keys(want), ...Object.keys(got)])].flatMap((k) => {
      const at = where ? where + '.' + k : k;
      if (!(k in want)) return [{ where: at, was: 'nothing', now: show(got[k]) }];
      return k in got || MAYBE in Object(want[k]) ? diff(want[k], got[k], at) : [{ where: at, was: show(want[k]), now: 'nothing' }];
    });
  }
  if (Array.isArray(want) && Array.isArray(got)) {
    if (want.length !== got.length) return [{ where, was: `${want.length} items`, now: `${got.length} items` }];
    return want.flatMap((v, i) => diff(v, got[i], `${where}[${i}]`));
  }
  if (Object.is(want, got)) return [];
  const [was, now] = around(want, got);
  return [{ where, was: typeof want === 'string' ? was : show(want), now: typeof got === 'string' ? now : show(got) }];
}
