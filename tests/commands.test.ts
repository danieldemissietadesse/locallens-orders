import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyNetwork,
  applyLiveAction,
  ownBusiness,
  uid,
  flows,
  type Identity,
} from '../shared/domain';
import { applyCommand } from '../shared/commands';
import type { ExtendedNetwork } from '../shared/types';
const users = ['seller', 'buyer', 'third'].map((x) => ({
  userId: x,
  email: x + '@example.test',
  displayName: x,
}));
function fixture() {
  let n = emptyNetwork() as ExtendedNetwork;
  for (const u of users)
    applyLiveAction(
      n,
      u,
      {
        type: 'register',
        data: {
          name: u.userId,
          category: 'Test',
          address: '1 ' + u.userId + ' St',
          city: 'Test',
          website: '',
          offers: [],
          needs: [],
          priority: '',
          listed: true,
          authority: true,
        },
      },
      { operator: true },
    );
  const ids = users.map((u) => ownBusiness(n, u)!.id);
  let id = uid();
  const act = (u: Identity, type: string, data?: unknown) => {
    const copy = structuredClone(n);
    applyCommand(
      copy,
      u,
      {
        type,
        agreementId: id,
        expectedRevision: copy.agreements.find((x) => x.id === id)?.revision,
        data,
      },
      { operator: false },
    );
    n = copy;
  };
  act(users[0], 'create-agreement', {
    requestId: id,
    title: 'Trial',
    description: 'Bounded test',
    dueDate: '2099-12-01',
    productionDate: '2099-11-30',
    window: '10–11 am',
    location: 'Test',
    confirmBy: '2099-11-29T12:00:00.000Z',
    paymentTerms: 'After receipt',
    cancellationTerms: 'Mutual consent',
    lines: [
      {
        id: uid(),
        sellerId: ids[0],
        buyerId: ids[1],
        description: 'Box',
        quantity: 1,
        unit: 'boxes',
        unitPriceCents: 1000,
      },
    ],
  });
  const estimate = () => {
    act(users[0], 'estimate', { extraCostCents: 400, baselineCents: 0, evidence: 'Cost sheet' });
    act(users[1], 'estimate', {
      extraCostCents: 0,
      baselineCents: 1500,
      evidence: 'Usual alternative',
    });
  };
  const activate = () => {
    estimate();
    act(users[0], 'approve');
    act(users[1], 'approve');
  };
  return {
    get n() {
      return n;
    },
    act,
    ids,
    id,
    estimate,
    activate,
  };
}
test('weekly limit is checked again when the final participant approves', () => {
  const f = fixture();
  f.estimate();
  f.act(users[1], 'approve');
  f.n.businesses[1].preferences = { weeklyLimitCents: 999, notifications: 'decisions' };
  assert.throws(() => f.act(users[0], 'approve'), /weekly/);
  assert.equal(f.n.agreements[0].status, 'draft');
  assert.equal(f.n.agreements[0].approvals[f.ids[0]], undefined);
});
test('credits need the buyer and supplier and cannot exceed the agreement line', () => {
  const f = fixture();
  f.activate();
  const line = f.n.agreements[0].lines[0].id;
  f.act(users[1], 'adjustment', { lineId: line, amountCents: 200, reason: 'One item missing' });
  const credit = f.n.agreements[0].adjustments![0];
  assert.equal(flows(f.n.agreements[0], f.ids[0]).revenue, 1000);
  assert.throws(() => f.act(users[2], 'approve-adjustment', credit.id), /not found/);
  f.act(users[0], 'approve-adjustment', credit.id);
  assert.equal(flows(f.n.agreements[0], f.ids[0]).revenue, 800);
  assert.throws(
    () => f.act(users[1], 'adjustment', { lineId: line, amountCents: 801, reason: 'Too much' }),
    /exceed/,
  );
});
test('final results require fulfillment evidence and settled credits', () => {
  const f = fixture();
  f.activate();
  const out = { extraCostCents: 1600, baselineCents: 0, evidence: 'Final receipt', fulfilled: true };
  assert.throws(() => f.act(users[0], 'outcome', out), /evidence/);
  f.act(users[0], 'milestone', { kind: 'prepared', evidence: 'Batch record', quantity: 1 });
  f.act(users[1], 'adjustment', {
    lineId: f.n.agreements[0].lines[0].id,
    amountCents: 200,
    reason: 'Shortage',
  });
  assert.throws(() => f.act(users[0], 'outcome', out), /credits/);
  f.act(users[0], 'decline-adjustment', f.n.agreements[0].adjustments![0].id);
  f.act(users[0], 'outcome', out);
  assert.equal(f.n.agreements[0].outcomes[f.ids[0]].extraCostCents, 1600);
  assert.throws(
    () =>
      f.act(users[1], 'adjustment', {
        lineId: f.n.agreements[0].lines[0].id,
        amountCents: 100,
        reason: 'Late',
      }),
    /final result/,
  );
});
test('test businesses cannot create proposals involving real businesses', () => {
  const f = fixture();
  f.n.businesses[0].testAccount = true;
  const a = f.n.agreements[0];
  assert.throws(() => f.act(users[0], 'edit-agreement', { ...a }), /Test accounts/);
});
test('founder can create a workspace without inviting themselves', () => {
  const n = emptyNetwork() as ExtendedNetwork;
  applyCommand(
    n,
    users[0],
    {
      type: 'register',
      data: {
        name: 'Founder business',
        category: 'Test',
        address: '1 Test St',
        city: 'Test',
        website: '',
        offers: [],
        needs: [],
        priority: '',
        listed: true,
        authority: true,
      },
    },
    { operator: true },
  );
  assert.equal(ownBusiness(n, users[0])?.name, 'Founder business');
});
