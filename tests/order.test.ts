import test from 'node:test';
import assert from 'node:assert/strict';
import { Order, creditCents, roles } from '../src/order';

test('only the two affected firms can settle a bakery credit, even on a three-party order', () => {
  const o = new Order();
  assert.equal(o.original, 25000);
  o.receive(18);
  assert.equal(o.credit?.amountCents, 1000);
  assert.equal(o.payable, 25000);
  const snapshot = o.timeline;
  assert.throws(() => o.decide('cafe', true), /awaiting your decision/);
  assert.throws(() => o.decide('cafe', false), /awaiting your decision/);
  assert.throws(() => o.decide('venue', true), /already/);
  assert.throws(() => o.report('venue'), /credits/);
  assert.deepEqual(o.timeline, snapshot);
  o.decide('bakery', true);
  assert.equal(o.payable, 24000);
  assert.throws(() => o.decide('bakery', true), /No open/);
  assert.equal(o.complete, false);
  for (const r of roles) o.report(r);
  assert.equal(o.complete, true);
  assert.deepEqual(
    roles.map((r) => o.result(r)),
    [11000, 3500, -3000],
  );
  assert.throws(() => o.report('cafe'));
});
test('a full shipment creates no adjustment', () => {
  const o = new Order();
  o.receive(20);
  assert.equal(o.payable, 25000);
  assert.equal(o.credit, undefined);
  for (const r of roles) o.report(r);
  assert.ok(o.complete);
});
test('stale and repeated writes leave the stored revision unchanged', () => {
  const o = new Order();
  const initial = o.revision;
  o.receive(17);
  const after = o.revision;
  assert.throws(() => o.decide('bakery', true, initial), /changed/);
  assert.throws(() => o.receive(7), /already counted/);
  assert.equal(o.revision, after);
  assert.equal(o.credit?.state, 'proposed');
  o.decide('bakery', false);
  assert.equal(o.payable, 25000);
  assert.equal(o.credit?.state, 'declined');
});
test('the estimate stays within the bakery line at every accepted quantity', () => {
  for (let i = 0; i <= 20; i++) {
    const o = new Order();
    o.receive(i);
    if (i < 20) o.decide('bakery', true);
    assert.equal(o.payable, 15000 + i * 500);
  }
  for (const q of [-1, 0.5, 21, Infinity, NaN]) assert.throws(() => creditCents(q));
});

test('the reviewer can correct a draft and the activity log retains both counts', () => {
  const order = new Order();
  order.receive(19);
  assert.match(order.timeline.at(-1)!.action, /from 18 to 19/);
  assert.equal(order.credit?.amountCents, 500);
  order.timeline.pop();
  assert.equal(order.timeline.length, 2);
});
