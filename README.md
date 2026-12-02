<!--
Suggested GitHub Description: Next.js 16 frontend for SendHome cross-border family remittance vaults, SEP-24 anchor flows, and fee comparisons on Stellar.
Suggested GitHub Topics: stellar, soroban, nextjs, tailwindcss, tanstack-query, remittances, sep-24, web3
-->

# SendHome Web

**Next.js 16 frontend for cross-border family remittance vaults, SEP-24 anchor cash-in/cash-out, and corridor fee comparisons on Stellar.**

**SendHome Web** gives diaspora senders a clear dashboard to cash in through Stellar anchors, create and fund programmable Soroban vaults, schedule household allowances, and lock payee earmarks—while giving home-country beneficiaries a mobile-first view to claim allowances, cash out locally, and release household bills.

---

## Table of Contents

- [Why Stellar & Soroban](#why-stellar--soroban)
- [Architecture](#architecture)
- [Quickstart](#quickstart)
- [Pages & User Flows](#pages--user-flows)
- [Wallet, Friendbot & Contract Integration](#wallet-friendbot--contract-integration)
- [Environment Variables](#environment-variables)
- [Testing (Playwright E2E)](#testing-playwright-e2e)
- [Screenshots](#screenshots)
- [Related Repositories](#related-repositories)
- [Roadmap](#roadmap)

---

## Why Stellar & Soroban

- **Multi-wallet support:** Connects **Freighter**, **xBull**, **Albedo**, and **Lobstr** via `@creit.tech/stellar-wallets-kit` (`v2.8.0`), defaulting to Stellar Testnet with a visible network badge.
- **Direct Soroban invocation:** Calls the deployed `SendHomeVault` contract (`CCOXYGS7J4EGZOOFHLXLPSA55BIJPO2QXDR7RUOZ4WCPED73DB3RLJPV`) via `@stellar/stellar-sdk` and TypeScript bindings generated from `sendhome-contracts`.
- **SEP-24 interactive rails:** Opens `testanchor.stellar.org` deposit and withdrawal flows inside an accessible modal/popup with real-time status polling.

---

## Architecture

```mermaid
flowchart LR
  User["Sender / Beneficiary"] -->|"Stellar Wallets Kit"| Web["sendhome-web (Next.js 16 + TanStack Query)"]
  Web -->|"Soroban RPC + Signed XDR"| Contract["SendHomeVault (Testnet)"]
  Web -->|"REST / SEP-24 / Fees / Events"| API["sendhome-api"]
  Web -->|"Testnet XLM Funding"| Friendbot["friendbot.stellar.org"]
```

---

## Quickstart

```bash
git clone https://github.com/sendhome-stellar/sendhome-web.git && cd sendhome-web
cp .env.example .env.local && pnpm install
pnpm dev
```

Open `http://localhost:3000`.

---

## Pages & User Flows

### 1. Landing & Fee Comparison Widget (`/`)
- Interactive calculator ([`FeeComparisonWidget`](src/components/fee-comparison-widget.tsx)) supporting **US → Nigeria (NGN)**, **UK → Nigeria (NGN)**, **US → Ghana (GHS)**, **US → Kenya (KES)**, and **UK → Kenya (KES)**.
- Fetches live comparisons from `sendhome-api` (`/fees/compare`) with an automatic client-side fallback if the API is offline.

### 2. Sender Dashboard (`/sender`)
- **Fund via Test Anchor (SEP-24):** Launches [`AnchorModal`](src/components/anchor-modal.tsx) (SEP-10 auth -> SEP-24 interactive deposit iframe/popup -> live status polling).
- **Create & Fund Vault:** Configure SAC token address, period duration, carry-over cap, and initial beneficiaries; deposit tokens into the vault.
- **Manage Beneficiaries & Earmarks:** Add/update/remove beneficiaries, create payee-locked earmarks (school fees, rent, clinic bills) with expiry, release or reclaim expired earmarks, pause/unpause, and withdraw remaining un-earmarked balance.
- **Indexed Event History:** Displays on-chain events indexed by `sendhome-api` with loading, error, and empty states.

### 3. Mobile-First Beneficiary Home (`/beneficiary`)
- Large claimable allowance card with per-period rate and total claimed counter.
- One-tap **Claim** (Soroban `claim_allowance`) and **Cash Out** (SEP-24 interactive withdrawal modal).
- **Household Earmarks** list allowing an active beneficiary to release funds strictly to the approved payee.

---

## Wallet, Friendbot & Contract Integration

- **Navbar ([`src/components/navbar.tsx`](src/components/navbar.tsx)):** Displays the `Stellar Testnet` badge, wallet connect/disconnect controls, and a one-click **Fund with Friendbot** helper (`https://friendbot.stellar.org`) for new testnet accounts.
- **Transaction Feedback ([`src/components/tx-status-banner.tsx`](src/components/tx-status-banner.tsx)):** Shows pending spinners, readable error alerts, and confirmation banners with direct `stellar.expert` testnet transaction links.
- **Accessibility:** Keyboard-navigable controls, `Escape`-to-close on `AnchorModal`, ARIA roles (`role="dialog"`, `role="status"`, `role="alert"`), and responsive mobile-first layouts.

---

## Environment Variables

See [`.env.example`](.env.example):

| Variable | Default | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Base URL for `sendhome-api` |
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet` | Network badge label |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | `Test SDF Network ; September 2015` | Stellar network passphrase |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | `https://soroban-testnet.stellar.org` | Soroban RPC URL |
| `NEXT_PUBLIC_VAULT_CONTRACT_ID` | `CCOXYGS7J4EGZOOFHLXLPSA55BIJPO2QXDR7RUOZ4WCPED73DB3RLJPV` | Deployed `SendHomeVault` ID |
| `NEXT_PUBLIC_USDC_SAC_ADDRESS` | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | Default testnet USDC SAC address |
| `NEXT_PUBLIC_ANCHOR_DOMAIN` | `testanchor.stellar.org` | Anchor domain |

---

## Testing (Playwright E2E)

```bash
pnpm lint       # ESLint
pnpm typecheck  # tsc --noEmit
pnpm build      # Production Next.js build
pnpm test       # Playwright E2E smoke test (uses window.__SENDHOME_MOCK_WALLET__)
```

---

## Screenshots

- _Placeholder:_ `docs/screenshots/landing-fee-widget.png` — Corridor fee comparison widget.
- _Placeholder:_ `docs/screenshots/sender-dashboard.png` — Sender vault, beneficiaries, and earmarks dashboard.
- _Placeholder:_ `docs/screenshots/beneficiary-mobile.png` — Mobile-first beneficiary claim & cash-out view.

---

## Related Repositories

- **Smart Contracts:** [`sendhome-stellar/sendhome-contracts`](https://github.com/sendhome-stellar/sendhome-contracts)
- **Backend & Indexer:** [`sendhome-stellar/sendhome-api`](https://github.com/sendhome-stellar/sendhome-api)

---

## Roadmap

- Multi-language localization (English, Yoruba, Twi, Swahili)
- Live SEP-38 quote preview inside `AnchorModal`
- One-click testnet USDC trustline (`changeTrust`) helper
- PWA installability for mobile beneficiaries
