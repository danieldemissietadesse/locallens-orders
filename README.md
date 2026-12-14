# LocalLens · Persistent business agents

[Explore the network](https://danieldemissie.com/showcase/locallens-orders/) · [Review a prior delivery](https://danieldemissie.com/showcase/locallens-orders/#desk) · [Read the planner](src/network.ts)

LocalLens gives businesses a shared view of the commitments they can make together. Each agent represents an owner’s requirements. A proposal has to benefit every participant, fit the delivery schedule and receive three independent approvals. The network can suggest terms. Each owner can stop the deal.

![Three agents compare a brunch contract, review costs and collect independent decisions.](docs/network.png)

## Negotiate the next brunch

1. In **Business network**, approve as Willow Hall and reload. The first vote survives. Veto as Field Café to stop the proposal.
2. Set **Coffee ready** to **08:15** and choose **Revise terms**. The café misses the 08:00 pickup. Choose **Propose direct delivery** to keep the 08:30 commitment and collect three new decisions.
3. Lower **Flasks available** to eight. Both routes fail even if their projected gains look attractive. **Reset** clears this browser’s network history and the separate delivery exercise.

The shared trip costs $10 for the bakery and $5 for the café. Two separate trips cost $20 each. The planner estimates the minimum viable batch price as fulfillment cost plus the profit a supplier gives up by taking this order. Willow Hall compares the combined price with its $350 alternative.

| Participant | Shared delivery calculation | Projected gain |
| --- | --- | ---: |
| Willow Hall | $350 alternative − $325 due | $25 |
| Orchard Bakery | $105 due − $55 production − $10 transport − $15 displaced profit | $25 |
| Field Café | $220 due − $180 production − $5 handoff − $10 displaced profit | $25 |

The planner splits the $75 surplus equally in whole cents and leaves the remainder with the buyer. Direct delivery reduces the surplus to $50. Any nonpositive individual gain blocks approval. These are fictional estimates. No merchant outcomes or transactions are claimed.

[Network events](web/network.ts) persist under `locallens.network.v1` in local storage. The browser validates and replays them on reload. Revision changes clear votes, one veto ends the current proposal and stale or repeated votes fail. Event-driven rules run when an input changes or an owner responds. No remote agent or background process runs. The demo exposes all three sample roles and cost assumptions in a single browser for inspection. Local storage provides neither tenant isolation nor transactional concurrency control.

## Reconcile the earlier delivery

Willow Hall ordered pastries from one business and coffee from another. Two pastry boxes are missing. Who can approve the $10 credit, and did everyone come out ahead? Select **Review prior delivery** to replay this separate earlier order.

![The LocalLens delivery desk shows a $250 order, a count of 18 and a proposed $10 credit.](docs/review.png)

## Try it in a minute

1. Open **Receiving log**. The sample row shows 18 of 20 boxes. Request the $10 credit.
2. Try approving as Field Café, or try closing the order early. Both actions leave the total at $250.
3. **Review as Orchard Bakery**, approve the credit and replay the final confirmations. The order closes at $240.
4. Switch between the venue, bakery and café. Then **Reset** and try a full delivery or a declined credit.

## Why the last step matters

A single total hides who bears the cost. The sample café expected to spend $120 fulfilling the order and spent $180 instead. With the default credit approved, the figures below show the difference.

| Participant | Comparison | Net benefit |
| --- | --- | ---: |
| Willow Hall | $350 alternative − $240 due | +$110 |
| Orchard Bakery | $90 due − $55 cost | +$35 |
| Field Café | $150 due − $180 cost | −$30 |

The café would have reason to revisit its quote before repeating the agreement. All amounts, evidence and businesses are fictional. This exercise illustrates an economic question without claiming merchant adoption or measured savings.

## Implementation

This public extract runs LocalLens’s TypeScript agreement rules with a new, self-contained demonstration interface.

- [Order scenario](src/order.ts) registers the three businesses, records estimates and approvals, and stages each action on a copy. A failed command leaves the visible order and timeline intact.
- [Command handler](shared/commands.ts) checks membership, authority, revisions, line amounts, evidence and settlement rules. The interface actually submits the disallowed commands.
- [Business calculations](shared/domain.ts) compute obligations and per-participant results in integer cents. Pending and declined credits leave the original amount due.
- [Browser interface](web/app.ts) lets the reviewer correct the saved extraction before submitting it. The timeline records count corrections. No model runs here.

The delivery review simulates identities, participant switching and final confirmations in one tab. It has no production login, database, payments or upload service. All sample records are included in the bundle. A real deployment must derive identity on the server, check permissions there and persist revisions atomically.

## Run locally

Use Node.js 22.14 or later and npm.

```sh
npm ci
npm run dev
```

Open the loopback URL printed in the terminal. No accounts or environment variables are required.

| Command | Checks |
| --- | --- |
| `npm test` | Agent planning, consent, veto, event replay, competing revisions, every possible delivery count from 0 through 20, invalid inputs, rejection, closure and participant outcomes |
| `npm run build` | Strict TypeScript check, then browser bundle and static assets in `dist/` |
| `npx playwright install chromium` | One-time download for browser tests |
| `npm run check` | Unit tests, build and browser scenarios at 320, 390, 768 and 1440 pixels |

With Chrome already installed, `BROWSER_CHANNEL=chrome npm run check` skips the browser download. [Browser checks](tests/browser.mjs) fail on page errors, external requests or horizontal overflow in the tested views. The [CI example](docs/ci-example.yml) installs Chromium on Linux and runs the same suite.

The static build uses relative asset paths and includes the license for the bundled Zod dependency.
