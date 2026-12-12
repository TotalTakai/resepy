import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatQuantity, parseIngredientBlock, parseIngredientLine, parseQuantity } from '../src/lib/ingredientParser.ts';

let n = 0;
const id = () => String(++n);
const p = (line: string) => {
  const r = parseIngredientLine(line, id);
  return r && { kind: r.kind, quantity: r.quantity, unit: r.unit, name: r.name, note: r.note };
};

test('quantities', () => {
  assert.equal(parseQuantity('2'), 2);
  assert.equal(parseQuantity('1.5'), 1.5);
  assert.equal(parseQuantity('1,5'), 1.5);
  assert.equal(parseQuantity('1/2'), 0.5);
  assert.equal(parseQuantity('1 1/2'), 1.5);
  assert.equal(parseQuantity('½'), 0.5);
  assert.equal(parseQuantity('1½'), 1.5);
  assert.equal(parseQuantity('a few'), null);
  assert.equal(parseQuantity(''), null);
});

test('lines', () => {
  assert.deepEqual(p('2 cups flour, sifted'), { kind: 'item', quantity: 2, unit: 'cups', name: 'flour', note: 'sifted' });
  assert.deepEqual(p('- 1 1/2 tsp salt'), { kind: 'item', quantity: 1.5, unit: 'tsp', name: 'salt', note: '' });
  assert.deepEqual(p('200g butter'), { kind: 'item', quantity: 200, unit: 'g', name: 'butter', note: '' });
  assert.deepEqual(p('3 eggs'), { kind: 'item', quantity: 3, unit: '', name: 'eggs', note: '' });
  assert.deepEqual(p('½ onion (finely chopped)'), { kind: 'item', quantity: 0.5, unit: '', name: 'onion', note: 'finely chopped' });
  assert.deepEqual(p('2 garlic cloves'), { kind: 'item', quantity: 2, unit: '', name: 'garlic cloves', note: '' });
  assert.deepEqual(p('Salt and pepper to taste'), { kind: 'item', quantity: null, unit: '', name: 'Salt and pepper to taste', note: '' });
  assert.deepEqual(p('1 can of tomatoes'), { kind: 'item', quantity: 1, unit: 'can', name: 'tomatoes', note: '' });
  assert.deepEqual(p('For the sauce:'), { kind: 'section', quantity: null, unit: '', name: 'For the sauce', note: '' });
  assert.equal(p('   '), null);
});

test('block paste splits into rows', () => {
  const rows = parseIngredientBlock('For the dough:\n2 cups flour\n\n1 tsp yeast\n• 3/4 cup water, warm', id);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.name), ['For the dough', 'flour', 'yeast', 'water']);
  assert.equal(rows[3].quantity, 0.75);
});

test('format', () => {
  assert.equal(formatQuantity(1.5), '1½');
  assert.equal(formatQuantity(0.25), '¼');
  assert.equal(formatQuantity(2), '2');
  assert.equal(formatQuantity(null), '');
});
