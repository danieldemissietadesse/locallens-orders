import { money } from '../shared/domain';
import { alternatives, apply, describe, initial, proposal, restore, status, type Change } from '../src/network';
import { names, roles, type Role } from '../src/order';

const key = 'locallens.network.v1';
const net = document.querySelector<HTMLElement>('#network')!;
let state = initial();
let persistent = true;

function load() {
  try { state = restore(localStorage.getItem(key)); }
  catch { persistent = false; }
}
function save() {
  try {
    if (state.history.length) localStorage.setItem(key, JSON.stringify(state.history));
    else localStorage.removeItem(key);
    persistent = true;
  } catch { persistent = false; }
}

const glyph = {
  venue: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-7h6v7',
  bakery: 'M3 7h18l-1 14H4zM8 10V6a4 4 0 1 1 8 0v4',
  cafe: 'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h1a3 3 0 0 1 0 6h-1M7 3v2M12 2v3',
};
function render(message = '') {
  const t = state.terms;
  const p = proposal(t);
  const stage = status(state);
  const options = alternatives(t);
  const better = options[0] && options[0].terms.shared !== t.shared;
  const guidance = !options.length ? 'Neither route meets all three agents’ requirements.'
    : options.length === 1 ? 'Only ' + (options[0].terms.shared ? 'shared delivery' : 'direct delivery') + ' works on these terms.'
    : 'One shared delivery saves ' + money(options[0].surplus - options[1].surplus) + ' over separate trips.';
  const count = Object.values(state.votes).filter(Boolean).length;
  function agent(role: Role) {
    const vote = state.votes[role];
    const amount = p.price[role];
    const gain = p.gains[role];
    const explanation = role === 'venue'
      ? money(t.outside) + ' solo quote − ' + money(amount) + ' due'
      : money(amount) + ' due − ' + money(p.costs[role]) + ' cost − ' + money(p.displaced[role]) + ' displaced profit';
    return `<div class="agent">
      <div class="business"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyph[role]}"/></svg>${names[role]}</div>
      <span>${role === 'venue' ? 'Host · 08:30 delivery' : role === 'bakery' ? 'Supply 20 pastry boxes' : 'Supply 10 coffee flasks'}</span>
      <strong class="${gain <= 0 ? 'loss' : ''}">${gain > 0 ? '+' : ''}${money(gain)}</strong>
      <span>${explanation}</span>
      <div class="vote">${vote === undefined && stage === 'In review'
        ? `<button data-owner="${role}" data-yes="1" aria-label="Approve as ${names[role]}">Approve</button>
           <button data-owner="${role}" data-yes="0" aria-label="Veto as ${names[role]}">Veto</button>`
        : vote === true ? '✓ Approved' : vote === false ? 'Vetoed' : 'On hold'}</div>
    </div>`;
  }
  const session = persistent ? 'Network saved on this device' : 'Storage unavailable · tab only';
  const route = t.shared
    ? 'At 08:00 the bakery collects coffee for one delivery. The bakery adds $10 for transport and the café adds $5 for handoff.'
    : 'Each supplier delivers directly. Transport costs $20 per business.';
  net.innerHTML = `<div class="intro"><div><small>LocalLens &nbsp; / &nbsp; Persistent business agents</small>
    <h1>Business network</h1><p>Three agents compare a new brunch order with each owner’s next best option.</p></div>
    <a class="jump" href="#desk">Review prior delivery ↓</a></div>
    <div class="netbox">
      <div class="netbanner"><div><small>LL-0143 &nbsp; / &nbsp; Proposal v${state.revision}</small>
       <h2>${t.shared ? 'One shared delivery' : 'Two direct deliveries'}</h2></div>
       <div><strong>${money(p.surplus)}</strong><span>Projected joint gain</span></div></div>
      <div class="agents">${roles.map(agent).join('')}</div>
      <div class="networkstate"><b>${stage} · ${count}/3 approved</b>
       <p>${p.blockers.join(' ') || (stage === 'Agreed' ? 'All three owners agreed to this version. No order was sent.'
         : stage === 'Vetoed' ? 'The proposal stopped. Revise terms to reopen review.'
         : 'Each owner has a veto. Changing terms clears every vote.')}</p></div>
    </div>
    <div class="policy panel"><div><h2>Agent inputs</h2>
      <p>${route} Both suppliers recover costs and displaced profit before the agents divide the remaining gain equally.</p></div>
      <form id="terms">
        <label>Solo quote ($)<input type="number" name="outside" min="200" max="500" required value="${t.outside / 100}"></label>
        <label>Coffee cost ($)<input type="number" name="coffeeCost" min="80" max="300" required value="${t.coffeeCost / 100}"></label>
        <label>Flasks available<input type="number" name="flasks" min="0" max="20" required value="${t.flasks}"></label>
        <label>Coffee ready<select name="ready"><option value="early">08:00</option><option value="late" ${t.ready ? '' : 'selected'}>08:15</option></select></label>
        <label>Route<select name="route"><option value="together">Shared</option><option value="apart" ${t.shared ? '' : 'selected'}>Direct</option></select></label>
        <button>Revise terms</button>
      </form>
    </div>
    <div class="compare"><span><b>Agent comparison</b> ${guidance}</span>${better ?
      `<button id="best">Propose ${options[0].terms.shared ? 'shared' : 'direct'} delivery →</button>` : ''}</div>
    <div class="netlog"><span role="status">${message || (state.history.length ? describe(state.history.at(-1)!) : 'Fictional scenario · Local rules')}</span>
      <span>${session}</span></div>
    <div class="historylog">${state.history.slice(-4, -1).reverse().map(c => '<span>' + describe(c) + '</span>').join('')}</div>`;
}

function change(input: Change) {
  try {
    state = apply(state, input);
    save();
    render();
  } catch (err) {
    render(err instanceof Error ? err.message : 'Review these terms again.');
  }
}
net.addEventListener('click', (event) => {
  if ((event.target as Element).closest('#best')) {
    const best = alternatives(state.terms)[0];
    if (best) change({ type: 'revise', revision: state.revision, terms: best.terms });
    return;
  }
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-owner]');
  if (button) change({ type: 'vote', revision: state.revision, owner: button.dataset.owner as Role, agree: button.dataset.yes === '1' });
});
net.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.target as HTMLFormElement);
  change({ type: 'revise', revision: state.revision, terms: {
    outside: Number(data.get('outside')) * 100, coffeeCost: Number(data.get('coffeeCost')) * 100,
    flasks: Number(data.get('flasks')), shared: data.get('route') === 'together', ready: data.get('ready') === 'early',
  } });
});
window.addEventListener('storage', (event) => {
  if (event.key !== key) return;
  load();
  render('Network changed in another tab. Review the updated terms.');
});
document.querySelector('#reset')!.addEventListener('click', () => {
  state = initial();
  save();
  render('Network reset.');
});
load();
render();
