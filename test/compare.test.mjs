import assert from 'node:assert/strict';
import test from 'node:test';
import { countMasks, diff, mask, scrub } from '../skills/unfuck/scripts/lib/compare.mjs';
import { readableHtml } from '../skills/unfuck/scripts/lib/flows.mjs';

test('what moves by itself is masked, everything next to it still counts', () => {
  const want = mask({ id: 'abc', total: 5, list: [1, 2], text: 'Order 77 costs $5' }, { id: 'xyz', total: 5, list: [1, 2], text: 'Order 91 costs $5' });
  assert.equal(countMasks(want), 2);
  assert.deepEqual(diff(want, { id: 'new', total: 5, list: [1, 2], text: 'Order 13 costs $5' }), []);
  assert.deepEqual(diff(want, { id: 'new', total: 6, list: [1], text: 'Order 13 costs $6' }).map((d) => d.where), ['total', 'list', 'text']);
  assert.equal(diff(want, { id: 7, total: 5, list: [1, 2], text: 'Order 1 costs $5' })[0].where, 'id', 'a masked value keeps its type');
});

test('a key that appears or vanishes is a difference', () => {
  assert.equal(diff({ a: 1 }, { a: 1, b: 2 })[0].where, 'b');
  assert.equal(diff({ a: 1, b: 2 }, { a: 1 })[0].now, 'nothing');
});

test('now is noise, a due date is behaviour', () => {
  assert.equal(scrub(new Date().toISOString()), '<now>');
  assert.equal(scrub(Date.now()), '<now>');
  assert.equal(scrub('2031-02-03T04:05:06Z'), '2031-02-03T04:05:06Z');
  assert.equal(scrub('see /tmp/x/file', [['/tmp/x', '<app>']]), 'see <app>/file');
});

test('html is compared by what a person can reach', () => {
  const a = readableHtml('<div class="a"><script>1</script><a class="b" href="/x">Go</a></div>');
  assert.equal(a, readableHtml('<div class="zz">\n <a href="/x" style="color:red">Go</a></div>'));
  assert.notEqual(a, readableHtml('<div><a href="/y">Go</a></div>'));
});
