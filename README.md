# LocalLens · A shared order across three businesses

[Try the delivery review](https://danieldemissie.com/showcase/locallens-orders/) · [Read the command handler](shared/commands.ts) · [See the tests](tests/order.test.ts)

Willow Hall ordered pastries from one business and coffee from another. Two pastry boxes are missing. Who can approve the $10 credit, and did everyone come out ahead?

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

The public version simulates identities, participant switching and final confirmations in one tab. It has no production login, database, payments or upload service. All sample records are included in the bundle. A real deployment must derive identity on the server, check permissions there and persist revisions atomically.

## Run locally

Use Node.js 22.14 or later and npm.

```sh
npm ci
npm run dev
```

Open the loopback URL printed in the terminal. No accounts or environment variables are required.

| Command | Checks |
| --- | --- |
| `npm test` | Domain rules, competing revisions, every possible delivery count from 0 through 20, invalid inputs, rejection, closure and participant outcomes |
| `npm run build` | Strict TypeScript check, then browser bundle and static assets in `dist/` |
| `npx playwright install chromium` | One-time download for browser tests |
| `npm run check` | Unit tests, build and browser scenarios at 320, 390, 768 and 1440 pixels |

With Chrome already installed, `BROWSER_CHANNEL=chrome npm run check` skips the browser download. [Browser checks](tests/browser.mjs) fail on page errors, external requests or horizontal overflow in the tested views. The [CI workflow](.github/workflows/checks.yml) installs Chromium on Linux and runs the same suite.

The static build uses relative asset paths and includes the license for the bundled Zod dependency.
