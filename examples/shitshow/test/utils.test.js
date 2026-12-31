import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTotal, formatMoney } from '../src/utils.js';

test('money looks like money', () => {
  assert.equal(formatMoney(1234.5), '$1,234.50');
});

test('a discount comes off', () => {
  assert.equal(calculateTotal({ amount: 200, discount: 25 }), 150);
});
