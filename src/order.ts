import { applyCommand } from '../shared/commands';
import {
  benefit,
  emptyNetwork,
  flows,
  money,
  ownBusiness,
  uid,
  type Identity,
  ProductError,
} from '../shared/domain';
import type { ExtendedNetwork } from '../shared/types';

export const names = { venue: 'Willow Hall', bakery: 'Orchard Bakery', cafe: 'Field Café' } as const;
export type Role = keyof typeof names;
export const roles = Object.keys(names) as Role[];
const user = (role: Role): Identity => ({
  userId: role,
  email: role + '@example.test',
  displayName: names[role],
});
export const manifest = [
  { supplier: 'bakery', item: 'Pastry boxes', quantity: 20, unit: 'boxes', unitPriceCents: 500 },
  { supplier: 'cafe', item: 'Coffee flasks', quantity: 10, unit: 'flasks', unitPriceCents: 1500 },
] as const;

// These values are a saved example of the review step. No upload, remote model,
// OCR or general parser runs in this browser demonstration.
export const receipt = {
  name: 'receiving.csv',
  record: 2,
  ordered: 20,
  received: 18,
  price: 500,
  item: 'Pastry boxes',
} as const;
export const draftFacts = { ordered: 20, received: 18, price: 500, item: 'Pastry boxes' } as const;
export function creditCents(delivered: number) {
  if (!Number.isInteger(delivered) || delivered < 0 || delivered > manifest[0].quantity)
    throw new ProductError('Enter a whole number between 0 and 20.');
  return (manifest[0].quantity - delivered) * manifest[0].unitPriceCents;
}

type Event = { actor: Role; action: string; revision: number };
export class Order {
  private state: ExtendedNetwork = emptyNetwork();
  private readonly id = uid();
  private readonly events: Event[] = [];
  private readonly costs = { venue: [0, 35000], bakery: [5500, 0], cafe: [18000, 0] } as const;
  constructor() {
    for (const role of roles)
      this.apply(
        this.state,
        role,
        'register',
        {
          name: names[role],
          category: 'Events',
          address: '1 Market Square',
          city: 'Sample',
          website: '',
          offers: [],
          needs: [],
          priority: '',
          listed: true,
          authority: true,
        },
        true,
      );
    this.apply(this.state, 'venue', 'create-agreement', {
      requestId: this.id,
      title: 'Saturday brunch',
      description: 'Breakfast service',
      dueDate: '2099-12-05',
      productionDate: '2099-12-04',
      confirmBy: '2099-12-03T14:00:00.000Z',
      window: '08:00 to 09:00',
      location: names.venue,
      paymentTerms: 'After delivery',
      cancellationTerms: 'Mutual consent',
      lines: manifest.map(({ supplier, item, ...line }) => ({
        ...line,
        description: item,
        id: uid(),
        sellerId: this.business(supplier),
        buyerId: this.business('venue'),
      })),
    });
    for (const role of roles) {
      this.apply(this.state, role, 'estimate', {
        extraCostCents: role === 'cafe' ? 12000 : this.costs[role][0],
        baselineCents: this.costs[role][1],
        evidence: 'Planning estimate',
      });
      this.apply(this.state, role, 'approve');
    }
    for (const line of manifest)
      this.apply(this.state, line.supplier, 'milestone', {
        kind: 'prepared',
        quantity: line.quantity,
        evidence: 'Packing slip',
      });
    this.events.push({
      actor: 'venue',
      action: 'All three businesses approved the order.',
      revision: this.revision,
    });
  }
  private apply(n: ExtendedNetwork, role: Role, type: string, data?: unknown, operator = false) {
    applyCommand(
      n,
      user(role),
      { type, data, agreementId: this.id, expectedRevision: n.agreements[0]?.revision },
      { operator },
    );
  }
  private business(role: Role) {
    return ownBusiness(this.state, user(role))!.id;
  }
  private get order() {
    return this.state.agreements[0];
  }
  get revision() {
    return this.order.revision;
  }
  get timeline() {
    return structuredClone(this.events);
  }
  get received() {
    return this.order.milestones?.find((m) => m.kind === 'received')?.quantity;
  }
  get credit() {
    return structuredClone(this.order.adjustments?.at(-1));
  }
  get complete() {
    return this.order.status === 'completed';
  }
  get original() {
    return this.order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
  }
  get payable() {
    return flows(this.order, this.business('venue')).spending;
  }
  result(role: Role) {
    const b = this.business(role);
    const actual = this.order.outcomes[b];
    return actual ? benefit(this.order, b, actual) : null;
  }

  // The original command handler mutates its input. Stage the entire operation so
  // errors or stale browser actions cannot leave a partial receipt in the order.
  private change(
    revision: number,
    actor: Role,
    action: string,
    task: (value: ExtendedNetwork) => void,
  ) {
    if (revision !== this.revision)
      throw new ProductError('Order changed. Review the latest version.', 409);
    const copy = structuredClone(this.state);
    task(copy);
    this.state = copy;
    this.events.push({ actor, action, revision: this.revision });
  }
  receive(quantity: number, revision = this.revision) {
    const amount = creditCents(quantity);
    if (this.received !== undefined) throw new ProductError('Delivery was already counted.');
    const review =
      quantity === draftFacts.received
        ? 'Confirmed row 2. '
        : 'Corrected the receiving log from ' + draftFacts.received + ' to ' + quantity + '. ';
    this.change(
      revision,
      'venue',
      review +
        (amount
          ? 'Requested ' +
            money(amount) +
            ' for ' +
            (20 - quantity) +
            (quantity === 19 ? ' missing box.' : ' missing boxes.')
          : 'Confirmed the full delivery.'),
      (n) => {
        this.apply(n, 'venue', 'milestone', {
          kind: 'received',
          quantity,
          evidence:
            receipt.name +
            ' (row ' +
            receipt.record +
            '). ' +
            review +
            'Counted ' +
            quantity +
            ' pastry boxes and 10 coffee flasks.',
        });
        if (amount)
          this.apply(n, 'venue', 'adjustment', {
            lineId: n.agreements[0].lines[0].id,
            amountCents: amount,
            reason: 'Short delivery on the bakery line.',
          });
      },
    );
  }
  decide(actor: Role, accept: boolean, revision = this.revision) {
    const credit = this.credit;
    if (!credit || credit.state !== 'proposed') throw new ProductError('No open credit remains.');
    if (actor === 'venue') throw new ProductError('The venue has already approved its request.');
    this.change(
      revision,
      actor,
      (accept ? 'Approved ' : 'Declined ') + money(credit.amountCents) + ' credit.',
      (n) => {
        this.apply(n, actor, accept ? 'approve-adjustment' : 'decline-adjustment', credit.id);
      },
    );
  }
  report(actor: Role, revision = this.revision) {
    if (this.received === undefined) throw new ProductError('Confirm delivery first.');
    const [extraCostCents, baselineCents] = this.costs[actor];
    this.change(revision, actor, 'Confirmed final figures.', (n) => {
      this.apply(n, actor, 'outcome', {
        extraCostCents,
        baselineCents,
        fulfilled: true,
        evidence: 'Sample final cost sheet',
      });
    });
  }
}
