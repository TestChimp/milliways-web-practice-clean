# Milliways Demo App (web)

  <img src="./docs/screenshot.png" alt width="300" align="right" style="margin-left: 3em; margin-bottom: 3em; border: 2px solid #444; border-radius: 12px; padding: 4px;" />

A demo restaurant stack inspired by The Restaurant at the End of the Universe: **web** (Angular under `web/`) and a shared **Node** backend.

## Repository layout

| Path | Contents |
|------|----------|
| `backend/` | Node demo API and Docker image |
| `web/` | **Angular** SPA — menu, cart, checkout, delivery, account |

## Features

- Browse the menu, choose spice levels and build an order
- Checkout with four delivery methods, destination planets, payment methods, tips and coupons
- Track a delivery
- **New in 1.1.0:** cancel an order, request a refund, schedule a delivery, keep an address book and filter order history
- Account page with past orders and total spent

The API is described in [`backend/openapi.yaml`](backend/openapi.yaml).

## Purpose

This is a **web starter app** for practising end-to-end and API testing with Playwright. Fork it and add your own tests.

The app features a food ordering flow with a space-themed menu, shopping cart, delivery tracking, and user account — providing UI journeys to practice **web** testing.

## Known Issues

This application contains intentionally placed bugs for testing purposes.

## Getting Started

1. Clone the repository
2. Start the demo backend with Docker:
   ```bash
   docker compose up --build -d
   ```
3. **Web:** `cd web && npm install && npm start` → [http://localhost:4200](http://localhost:4200)

The local API is exposed at `http://localhost:3001`. The Angular dev server proxies API calls via `web/proxy.conf.json`.

Optional: `./scripts/qa/local-up.sh` (Docker + health wait).

## Tests

Start the backend and the web app first (see above).

| What | Command |
|------|---------|
| End to end and API (Playwright) | `cd tests && npm install && BASE_URL=http://localhost:4200 npm test` |
| Backend unit tests (Node 22 or later) | `cd backend && npm install && npm test` |
| Web unit tests (needs Chrome) | `cd web && npm install && npm test` |
| Unit coverage reports | `npm run test:coverage` in `backend/` and in `web/` (writes `coverage/lcov.info`) |

One end to end test (express delivery countdown) fails because of an intentional bug.

### Feature flags

The order page reads three flags through OpenFeature ([`feature-flags.ts`](web/src/app/core/feature-flags.ts)): `teleport-delivery`, `checkout-coupon-field` and `checkout-tip-presets`. To try another arm, set `window.__MILLIWAYS_FLAGS` before the app loads, as `tests/e2e/orders/checkout-flags.spec.js` does.

## Community

Join our [Slack](https://join.slack.com/t/mobile-next/shared_invite/zt-37fdhc001-CjZkz8QIZB8dSi486~F0uA), let's talk.
