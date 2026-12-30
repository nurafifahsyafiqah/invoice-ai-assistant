import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPolicy, strictest } from '../src/policy.js';
import { normaliseInvoice } from '../src/invoice.js';

const good = { vendor: 'V', invoiceNumber: '1', invoiceDate: '2026-11-01', dueDate: null, poNumber: 'PO-1', currency: 'MYR', subtotal: 100, tax: 0, total: 100 };
const ok = { vendorApproved: true, isDuplicate: false };
const route = (change, facts = ok) => applyPolicy({ ...good, ...change }, facts).route;
const amount = (n) => ({ subtotal: n, total: n });

test('amount limits, including the exact boundaries', () => {
  for (const [n, expected] of [[1000, 'auto_approve'], [1000.01, 'manager'], [10000, 'manager'], [10000.01, 'finance'], [50000, 'finance'], [50000.01, 'director']]) {
    assert.equal(route(amount(n)), expected, String(n));
  }
});
test('hold reasons', () => {
  assert.equal(route({ total: 101 }), 'hold');
  assert.equal(route({ invoiceNumber: null }), 'hold');
  assert.equal(route({}, { ...ok, vendorApproved: false }), 'hold');
  assert.equal(route({}, { ...ok, isDuplicate: true }), 'hold');
});
test('foreign currency and missing PO raise the route', () => {
  assert.equal(route({ currency: 'SGD' }), 'finance');
  assert.equal(route({ poNumber: null }), 'manager');
  assert.equal(route({ ...amount(60000), poNumber: null }), 'director');
});
test('cents are compared without floating point errors', () => {
  assert.equal(route({ subtotal: 0.1, tax: 0.2, total: 0.3 }), 'auto_approve');
});
test('strictest picks the later route', () => assert.equal(strictest('manager', 'hold', 'auto_approve'), 'hold'));
test('malformed model output becomes null', () => {
  const invoice = normaliseInvoice({ vendor: 5, invoiceDate: '2026-02-31', total: '100', tax: -1, currency: 'ringgit' });
  assert.ok(Object.values(invoice).every((v) => v === null));
});
