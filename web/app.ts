import './network';
import { money } from '../shared/domain';
import {
  Order,
  creditCents,
  draftFacts,
  manifest,
  names,
  receipt,
  roles,
  type Role,
} from '../src/order';

const desk = document.querySelector<HTMLElement>('#desk')!;
const announce = document.querySelector<HTMLElement>('#announce')!;
let order = new Order();
let count: number = draftFacts.received;
let permissionTested = false;
let early = false;
let role: Role = 'venue';

const icons = {
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  box: 'm12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M8 4.5l9 5',
  check: 'm5 12 4 4L19 6',
  source: 'M5 3h10l4 4v14H5zM9 11h6M9 15h6M14 3v5h5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v1',
  bag: 'M3 7h18l-1 14H4zM8 10V6a4 4 0 1 1 8 0v4',
  cafe: 'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h1a3 3 0 0 1 0 6h-1M7 3v2M12 2v3',
  venue: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-7h6v7',
  clock: 'M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0M12 7v5l3 2',
};
const icon = (key: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const foods = [
  `<path d="M13 42 9 27l9-6 8-6 19 5 6 8-5 12-9 4z" fill="#d9923d"/><path d="m15 42-5-15q1-7 8-6-1-8 9-6 5-6 11 0 7-2 9 6 7 1 7 8l-7 15-7 1-8-9-9 8z" fill="#f5be60"/><path d="M18 21l5 17m4-23 2 19m9-19-4 19m13-13-8 17M10 27l7 9m36-8-7 9"/>`,
  `<path fill="#9db9ab" d="M12 24q2-4 8-4h19q5 0 6 4l3 23q0 5-6 5H16q-6 0-6-5z"/><path d="M45 26h4q10 1 5 11l-6 6M14 23h29" /><path d="M19 13h20v8H19zM22 8h14v5H22z" fill="#edece2"/><path d="M21 27v18" stroke="#f6fff4" stroke-width="3"/><path d="M31 35h13v9H31z" fill="#eae7d6"/>`,
];
const product = (i: number) =>
  `<svg viewBox="0 0 64 64" class="food" aria-hidden="true"><g stroke="#493729" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none">${foods[i]}</g></svg>`;
const btn = (id: string, label: string, css = 'primary') =>
  `<button data-do="${id}" class="${css}">${label}${css === 'primary' ? icon('arrow') : ''}</button>`;

function review() {
  const credit = creditCents(count);
  return `<h2>Check the delivery</h2>
 <p>The packing slip lists 20 pastry boxes. The receiving log shows 18. Confirm the count or correct it below.</p>
 <div class="counter"><label for="qty">Boxes received</label>
 <span><button data-do="less" aria-label="One less box" ${count === 0 ? 'disabled' : ''}>−</button><input id="qty" aria-describedby="summary" type="number" min="0" max="20" value="${count}" inputmode="numeric"><button data-do="more" aria-label="One more box" ${count === 20 ? 'disabled' : ''}>+</button></span></div>
 <div id="summary"><span>${20 - count} missing × $5</span> <strong>${money(credit)} credit</strong></div>
 ${btn('submit', credit ? 'Request ' + money(credit) + ' credit' : 'Confirm full delivery')}
 <details><summary>${icon('source')} Receiving log <span>Row 2</span></summary>
 <div class="slip"><b>${receipt.name} · Sample</b><code>item,ordered,received,unit_usd<br>${receipt.item},${receipt.ordered},${receipt.received},${receipt.price / 100}</code><p>This saved extraction is an example of the AI review step. No live model runs here. The venue makes the final count.</p></div></details>`;
}
function permission() {
  const credit = money(order.credit!.amountCents);
  return `<h2>Who can approve ${credit}?</h2><p>The venue has requested a bakery credit. Try approving it as the café, then switch to the bakery.</p>
 <div class="rule"><b>${icon('check')} Willow Hall</b><span>Requested</span></div>
 <div class="rule"><b>${icon('bag')} Orchard Bakery</b><span>Pending</span></div>
 ${permissionTested ? `<div class="alert">${icon('lock')}<div><b>Approval blocked</b><p>The café supplied coffee. It cannot change the bakery’s amount. The order is unchanged.</p></div></div>` : btn('blocked', 'Try approval as Field Café', 'secondary')}
 ${btn('bakery', 'Review as Orchard Bakery')}
 ${early ? '<p class="explain">The credit must be resolved before the order can close.</p>' : btn('early', 'Try closing the order', 'quiet')}`;
}
function resolve() {
  const credit = order.credit!.amountCents;
  return `<h2>Review the credit</h2><p>Willow Hall received ${order.received} of 20 pastry boxes. The original bakery line was $100.</p>
 <div class="rule"><b>Credit requested</b><span>${money(credit)}</span></div>
 <div class="rule"><b>Bakery total if approved</b><span>${money(10000 - credit)}</span></div>
 ${btn('approve', 'Approve ' + money(credit) + ' credit')}${btn('decline', 'Decline credit', 'secondary')}${btn('back', 'Return to Willow Hall', 'quiet')}`;
}
function outcome() {
  const status = order.credit?.state;
  const title =
    status === 'accepted'
      ? 'Credit approved'
      : status === 'declined'
        ? 'Credit declined'
        : 'Receipt confirmed';
  return `<h2>${order.complete ? 'Order closed' : title}</h2><p>${order.complete ? 'Switch participants to see each business’s own figures. The café spent more than it earned.' : 'The venue owes ' + money(order.payable) + '. Replay the final confirmations for all three businesses to see their individual results.'}</p>
 ${order.complete ? `<div class="switch">${roles.map((r) => `<button data-do="${r}" aria-pressed="${role === r}">${r === 'cafe' ? 'Café' : r === 'bakery' ? 'Bakery' : 'Venue'}</button>`).join('')}</div><div class="balance"><span>${names[role]} · Net benefit</span><strong>${money(order.result(role)!)}</strong><small>${role === 'venue' ? '$350 alternative cost less ' + money(order.payable) + ' order cost' : role === 'bakery' ? money(order.payable - 15000) + ' received less $55 cost' : '$150 received less $180 cost'}</small></div>${btn('restart', 'Review another count', 'secondary')}` : `<div class="rule"><b>Original agreement</b><span>${money(order.original)}</span></div><div class="rule"><b>Final amount</b><span>${money(order.payable)}</span></div>${btn('close', 'Replay final confirmations')}`}`;
}

function render(message = '', focus?: string) {
  const open = order.credit?.state === 'proposed';
  const first = order.received === undefined;
  const item = first ? review() : open ? (role === 'bakery' ? resolve() : permission()) : outcome();
  const stage = first
    ? 'Delivery review'
    : open
      ? 'Credit pending'
      : order.complete
        ? 'Completed'
        : 'Reconciled';
  desk.innerHTML = `<div class="intro"><div><small>Agreements &nbsp; / &nbsp; LL-0142</small>
 <h1>Saturday brunch</h1><p>One venue, two suppliers. Check what arrived and settle any difference.</p></div>
 <span class="status">${icon(open ? 'clock' : first ? 'box' : 'check')}${stage}</span></div>
 <div class="columns">
 <section class="panel sheet"><div class="cardhead"><h2>Order summary</h2><span class="muted">3 businesses</span></div>
 <div class="vendor">${icon('venue')} Deliver to <b>Willow Hall</b></div>
 ${manifest.map((line, i) => `<div class="line">${product(i)}<div><b>${line.item}</b><span>${names[line.supplier]}</span></div><div class="amount"><b>${money(line.quantity * line.unitPriceCents)}</b><span>${line.quantity} × ${money(line.unitPriceCents)}</span></div></div>`).join('')}
 ${order.credit ? `<div class="discount">Credit · ${order.credit.state}<span>${order.credit.state === 'accepted' ? '−' : ''}${money(order.credit.amountCents)}</span></div>` : ''}
 <div class="total"><span>Order total</span><strong>${money(order.payable)}</strong></div>
 <div class="footnote">${icon('lock')} Each supplier can only change its own line.</div></section>
 <aside class="panel action" tabindex="-1"><div class="actor">${icon(role === 'bakery' ? 'bag' : role)} Acting as <b>${names[role]}</b></div>${item}</aside>
 <section class="panel history"><div class="cardhead"><h2>Activity</h2><span>Latest first</span></div>
 <ol>${order.timeline
   .reverse()
   .map((e) => `<li><i></i><div><b>${names[e.actor]}</b><span>${e.action}</span></div></li>`)
   .join('')}</ol></section></div>`;
  announce.textContent = message;
  if (focus)
    desk.querySelector<HTMLElement>('[data-do="' + focus + '"]')?.focus({ preventScroll: true });
  else if (message) desk.querySelector<HTMLElement>('aside')?.focus({ preventScroll: true });
}
function reset() {
  order = new Order();
  count = draftFacts.received;
  role = 'venue';
  permissionTested = false;
  early = false;
  render('Sample order reset.');
}
document.getElementById('reset')!.onclick = reset;

function updateCount(q: number) {
  const input = document.querySelector<HTMLInputElement>('#qty')!;
  const summary = document.getElementById('summary')!;
  const submit = document.querySelector<HTMLButtonElement>('[data-do="submit"]')!;
  try {
    const value = creditCents(q);
    count = q;
    document.querySelector<HTMLButtonElement>('[data-do="more"]')!.disabled = q === 20;
    document.querySelector<HTMLButtonElement>('[data-do="less"]')!.disabled = q === 0;
    summary.innerHTML = `<span>${20 - count} missing × $5</span><strong>${money(value)} credit</strong>`;
    submit.disabled = false;
    submit.innerHTML =
      (value ? 'Request ' + money(value) + ' credit' : 'Confirm full delivery') + icon('arrow');
    input.removeAttribute('aria-invalid');
  } catch {
    summary.textContent = 'Enter a whole number between 0 and 20.';
    input.setAttribute('aria-invalid', 'true');
    submit.disabled = true;
  }
}
desk.oninput = (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id === 'qty') updateCount(input.valueAsNumber);
};
desk.onclick = (e) => {
  const action = (e.target as Element).closest('button')?.dataset.do;
  if (!action) return;
  if (action === 'restart') return reset();
  if (action === 'less' || action === 'more') {
    count = Math.max(0, Math.min(20, count + (action === 'more' ? 1 : -1)));
    return render(money(creditCents(count)) + ' credit', action);
  }
  if (action === 'submit') order.receive(count);
  if (action === 'blocked') {
    try {
      order.decide('cafe', true);
    } catch (err) {
      if (!(err instanceof Error && err.message.includes('awaiting your decision'))) throw err;
      permissionTested = true;
    }
  }
  if (action === 'early') {
    try {
      order.report('venue');
    } catch (err) {
      if (!(err instanceof Error && err.message.includes('credits'))) throw err;
      early = true;
    }
  }
  if (roles.includes(action as Role)) role = action as Role;
  if (action === 'back') role = 'venue';
  if (action === 'approve' || action === 'decline') order.decide('bakery', action === 'approve');
  if (action === 'close') {
    for (const r of roles) order.report(r);
    role = 'cafe';
  }
  render(
    action === 'blocked'
      ? 'Café approval blocked.'
      : action === 'early'
        ? 'Close blocked until credit is settled.'
        : 'Order view updated.',
    order.complete && action !== 'close' ? action : undefined,
  );
};
render();
