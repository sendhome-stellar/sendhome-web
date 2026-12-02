<!--
Suggested GitHub Description: Next.js 16 frontend for SendHome cross-border family remittance vaults, SEP-24 anchor flows, and fee comparisons on Stellar.
Suggested GitHub Topics: stellar, soroban, nextjs, tailwindcss, tanstack-query, remittances, sep-24, web3
-->

# SendHome Web

**Next.js 16 frontend for cross-border family remittance vaults, SEP-24 anchor cash-in/cash-out, and corridor fee comparisons on Stellar.**

SendHome Web gives diaspora senders an intuitive dashboard to fund through Stellar anchors, configure scheduled allowances and payee-locked earmarks on Soroban, and gives home-country beneficiaries a mobile-first experience to claim allowances and cash out to local currency.

## Why Stellar & Soroban

- **Wallet-native signing:** Integrates Freighter, xBull, Albedo, and Lobstr via `@creit.tech/stellar-wallets-kit`.
- **Direct Soroban contract bindings:** Calls `SendHomeVault` on Stellar Testnet via generated TypeScript bindings (`make bindings`).
- **SEP-24 interactive rails:** Opens `testanchor.stellar.org` deposit and withdrawal flows directly in an accessible modal/popup with live status polling.

## Architecture

```mermaid
flowchart LR
  User["Sender / Beneficiary"] -->|"Wallet Kit"| Web["sendhome-web (Next.js 16)"]
  Web -->|"Generated Bindings"| Contract["SendHomeVault (Testnet)"]
  Web -->|"REST / SEP-24 / Fees"| API["sendhome-api"]
  Web -->|"Friendbot"| Friendbot["friendbot.stellar.org"]
```

## Quickstart

```bash
git clone https://github.com/sendhome-stellar/sendhome-web.git && cd sendhome-web
cp .env.example .env.local && pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## Testnet Contract

- `SendHomeVault`: `CCOXYGS7J4EGZOOFHLXLPSA55BIJPO2QXDR7RUOZ4WCPED73DB3RLJPV`
- Explorer: <https://lab.stellar.org/r/testnet/contract/CCOXYGS7J4EGZOOFHLXLPSA55BIJPO2QXDR7RUOZ4WCPED73DB3RLJPV>

## Screenshots

- _Placeholder:_ `docs/screenshots/landing-fee-widget.png` — Corridor fee comparison widget.
- _Placeholder:_ `docs/screenshots/sender-dashboard.png` — Sender vault, beneficiaries, and earmarks dashboard.
- _Placeholder:_ `docs/screenshots/beneficiary-mobile.png` — Mobile-first beneficiary claim & cash-out view.

## Roadmap

- Multi-language localization (English, Yoruba, Hausa, Twi, Swahili)
- PWA installability and offline-cached claim history for mobile beneficiaries
- Live SEP-38 quote preview inside the Sender deposit modal
- Full Playwright E2E suite against local Soroban quickstart container
