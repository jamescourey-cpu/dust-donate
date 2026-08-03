# Dust Donate 🦟

Turn your crypto dust into impact.

A dApp + smart contract system that aggregates small wallet balances ("dust") and auto-donates them to charity once a pool threshold is reached.

## Architecture

```
dust-donate/
├── contracts/                ← Solidity smart contract (EVM)
│   ├── DustDonateAggregator.sol
│   ├── deploy.js
│   ├── hardhat.config.js
│   └── test/
└── frontend/                 ← React dApp
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   ├── hooks/
    │   └── utils/config.js
    └── index.html
```

## How it works

1. User connects wallet → app scans for tokens under $10 ("dust")
2. User clicks "Donate" → tokens approved + deposited to aggregator contract
3. Contract pools donations per token type
4. When any token pool hits $50 (configurable), auto-sweeps to charity
5. Owner (you) manages protocol fee (default 0.5%) and charity address

## Deploy

```bash
cd contracts
npm install
# Set PRIVATE_KEY in env
npx hardhat run deploy.js --network polygonAmoy
```

Copy the deployed address into `frontend/src/utils/config.js`.

## Frontend dev

```bash
cd frontend
npm install
cp .env.example .env  # add WalletConnect Project ID
npm run dev
```

## Roadmap

- [x] Smart contract (aggregation, auto-sweep, fee)
- [x] Frontend wallet connect + dust scanner
- [ ] Token swap (dust → USDC)
- [ ] Multi-chain (Arbitrum, Base, Solana)
- [ ] Browser extension (auto-detect dust on any dApp)
- [ ] Donation receipts / tax docs
- [ ] Gas sponsorship (meta-transactions)