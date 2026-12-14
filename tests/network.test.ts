import test from 'node:test';
import assert from 'node:assert/strict';
import { alternatives, apply, initial, proposal, restore, status, type Network } from '../src/network';
import { roles, type Role } from '../src/order';

const vote = (s: Network, owner: Role, agree = true) =>
  apply(s, { type: 'vote', revision: s.revision, owner, agree });

test('three gains equal surplus after displacement and costs, including cent remainders', () => {
  const t = initial().terms;
  const p = proposal(t);
  assert.deepEqual(p.gains, { venue: 2500, bakery: 2500, cafe: 2500 });
  assert.equal(p.price.venue, 32500);
  assert.equal(proposal({ ...t, shared: false }).surplus, 5000);
  for (let cost = 8000; cost <= 30000; cost += 31) {
    const r = proposal({ ...t, coffeeCost: cost });
    assert.equal(roles.reduce((sum, role) => sum + r.gains[role], 0), r.surplus);
    assert.equal(r.price.venue, r.price.bakery + r.price.cafe);
    assert.equal(r.blockers.length > 0, roles.some(role => r.gains[role] <= 0));
  }
});

test('capacity and owner economics block consensus independently', () => {
  for (const patch of [{ flasks: 9 }, { outside: 27500 }]) {
    const state = initial();
    const revised = apply(state, { type: 'revise', revision: 1, terms: { ...state.terms, ...patch } });
    assert.equal(status(revised), 'Blocked');
    assert.throws(() => vote(revised, 'venue'));
  }
});

test('veto stops consent, revised terms clear decisions and stale votes fail', () => {
  const held = vote(vote(initial(), 'venue'), 'cafe', false);
  assert.equal(status(held), 'Vetoed');
  assert.throws(() => vote(held, 'bakery'));
  const next = apply(held, { type: 'revise', revision: 1, terms: { ...held.terms, shared: false } });
  assert.deepEqual(next.votes, {});
  assert.throws(() => apply(next, { type: 'vote', revision: 1, owner: 'venue', agree: true }));
  assert.throws(() => vote(vote(next, 'venue'), 'venue'));
  const agreed = roles.reduce((s, role) => vote(s, role), next);
  assert.equal(status(agreed), 'Agreed');
  assert.deepEqual(restore(JSON.stringify(agreed.history)), agreed);
  assert.throws(() => restore('[{"type":"vote","owner":"operator","agree":true,"revision":1}]'));
});

test('planner compares feasible routes before maximizing gains', () => {
  const t = initial().terms;
  assert.deepEqual(alternatives(t).map(p => p.surplus), [7500, 5000]);
  const late = alternatives({ ...t, ready: false });
  assert.equal(late.length, 1);
  assert.equal(late[0].terms.shared, false);
  assert.deepEqual(alternatives({ ...t, flasks: 8 }), []);
});
