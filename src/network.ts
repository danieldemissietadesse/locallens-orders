import { z } from 'zod';
import { names, roles, type Role } from './order';

const terms = z.strictObject({
  outside: z.number().int().min(20000).max(50000),
  coffeeCost: z.number().int().min(8000).max(30000),
  flasks: z.number().int().min(0).max(20),
  shared: z.boolean(),
  ready: z.boolean().default(true),
});
const event = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('revise'), revision: z.number().int(), terms }),
  z.strictObject({
    type: z.literal('vote'), revision: z.number().int(),
    owner: z.enum(['venue', 'bakery', 'cafe']), agree: z.boolean(),
  }),
]);
export type Terms = z.infer<typeof terms>;
export type Change = z.infer<typeof event>;
export type Network = {
  terms: Terms;
  revision: number;
  votes: Partial<Record<Role, boolean>>;
  history: Change[];
};

export const initial = (): Network => ({
  terms: { outside: 35000, coffeeCost: 18000, flasks: 10, shared: true, ready: true },
  revision: 1, votes: {}, history: [],
});

// Each supplier must recover fulfillment cost and the margin on displaced work.
// Prices are per batch. Split any surplus equally, with rounding left to the buyer.
export function proposal(input: Terms) {
  const t = terms.parse(input);
  const costs = { bakery: 5500 + (t.shared ? 1000 : 2000), cafe: t.coffeeCost + (t.shared ? 500 : 2000) };
  const displaced = { bakery: 1500, cafe: 1000 };
  const bakeryFloor = costs.bakery + displaced.bakery;
  const cafeFloor = costs.cafe + displaced.cafe;
  const surplus = t.outside - bakeryFloor - cafeFloor;
  const share = Math.max(0, Math.floor(surplus / 3));
  const bakery = bakeryFloor + share;
  const cafe = cafeFloor + share;
  const gains = { venue: t.outside - bakery - cafe, bakery: share, cafe: share };
  const blockers: string[] = [];
  if (t.shared && !t.ready) blockers.push('The café misses the 08:00 bakery handoff.');
  if (t.flasks < 10) blockers.push('Field Café needs capacity for 10 flasks.');
  if (roles.some((role) => gains[role] <= 0))
    blockers.push('At least one owner cannot beat their alternative.');
  return { costs, displaced, gains, surplus, price: { bakery, cafe, venue: bakery + cafe }, blockers };
}

// Compare the same obligations under both routes. A higher total cannot
// override any agent’s feasibility constraint or an owner’s decision.
export function alternatives(input: Terms) {
  return [true, false].map(shared => {
    const terms = { ...input, shared };
    return { terms, ...proposal(terms) };
  }).filter(option => !option.blockers.length)
    .sort((a, b) => b.surplus - a.surplus);
}

export function status(state: Network) {
  if (proposal(state.terms).blockers.length) return 'Blocked';
  if (roles.some((role) => state.votes[role] === false)) return 'Vetoed';
  return roles.every((role) => state.votes[role]) ? 'Agreed' : 'In review';
}

export function apply(state: Network, input: Change): Network {
  const change = event.parse(input);
  if (change.revision !== state.revision) throw new Error('Review the latest terms.');
  const history = [...state.history, change];
  if (change.type === 'revise') {
    if (JSON.stringify(state.terms) === JSON.stringify(change.terms))
      throw new Error('Change a term to start a fresh proposal.');
    return { terms: change.terms, revision: state.revision + 1, votes: {}, history };
  }
  if (status(state) !== 'In review') throw new Error('This proposal cannot collect decisions.');
  if (change.owner in state.votes) throw new Error('Owner already decided.');
  return { ...state, history, votes: { ...state.votes, [change.owner]: change.agree } };
}

export function restore(serialized: string | null): Network {
  if (!serialized) return initial();
  const changes = z.array(event).parse(JSON.parse(serialized));
  return changes.reduce(apply, initial());
}

export function describe(change: Change) {
  if (change.type === 'vote')
    return names[change.owner] + (change.agree ? ' approved' : ' vetoed') + ' v' + change.revision;
  return 'Terms revised · v' + (change.revision + 1) + ' · prior votes cleared';
}
