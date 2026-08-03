// ─── Config ──────────────────────────────────────────────────────
// Update these when you deploy on mainnet.

export const POLYGON_AMOY = {
  chainId: 80002,
  aggregatorAddress: '0xBdaf11C2476D0f086cC199c87586253884fed7aa', // Polygon Amoy deployment
  explorer: 'https://amoy.polygonscan.com',
  rpcUrl: 'https://rpc-amoy.polygon.technology/',
  name: 'Polygon Amoy',
  nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
};

export const POLYGON_MAINNET = {
  chainId: 137,
  aggregatorAddress: '0x0000000000000000000000000000000000000000', // TODO: replace after deploy
  explorer: 'https://polygonscan.com',
  rpcUrl: 'https://polygon-rpc.com/',
  name: 'Polygon',
  nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
};

// Which chain to default to — set to POLYGON_MAINNET when ready
export const ACTIVE_CHAIN = POLYGON_AMOY;

// Sweep threshold in USDC (display purposes)
export const SWEEP_THRESHOLD_DISPLAY = 50;

// Common dust tokens (addresses for Polygon Amoy testnet as example)
// Replace with real addresses after you've populated them
export const KNOWN_TOKENS = {
  // USDC (Mock USDC(PoS) on Amoy)
  '0x8b0180f2101c8260d49339abfee87927412494b4': {
    symbol: 'USDC',
    name: 'Mock USDC(PoS)',
    decimals: 6,
    logo: 'https://cryptologos.cc/logos/usd-coin-usdc-logo.svg',
  },
  // PoS WETH (Polygon mapped token)
  '0x52eF3d68BaB452a294342DC3e5f464d7f610f72E': {
    symbol: 'WETH',
    name: 'Wrapped Ether',
    decimals: 18,
    logo: 'https://cryptologos.cc/logos/ethereum-eth-logo.svg',
  },
  // POL (native token representation)
  native: {
    symbol: 'POL',
    name: 'Polygon',
    decimals: 18,
    logo: 'https://cryptologos.cc/logos/polygon-matic-logo.svg',
  },
};

export const AGGREGATOR_ABI = [
  // ─── State ───
  { inputs: [], name: 'charity', outputs: [{ internalType: 'address', name: '', type: 'address' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'sweepThreshold', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'feeBps', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ internalType: 'address', name: '', type: 'address' }], name: 'poolBalances', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ internalType: 'address', name: '', type: 'address' }], name: 'lifetimeDonated', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ internalType: 'address', name: 'user', type: 'address' }, { internalType: 'address', name: 'token', type: 'address' }], name: 'getUserDonation', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ internalType: 'address', name: 'token', type: 'address' }], name: 'isSweepable', outputs: [{ internalType: 'bool', name: '', type: 'bool' }], stateMutability: 'view', type: 'function' },

  // ─── Write ───
  { inputs: [{ internalType: 'address', name: 'token', type: 'address' }, { internalType: 'uint256', name: 'amount', type: 'uint256' }], name: 'donate', outputs: [], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ internalType: 'address', name: 'token', type: 'address' }], name: 'sweep', outputs: [], stateMutability: 'nonpayable', type: 'function' },

  // ─── Events ───
  { inputs: [{ indexed: true, internalType: 'address', name: 'donor', type: 'address' }, { indexed: true, internalType: 'address', name: 'token', type: 'address' }, { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' }, { indexed: false, internalType: 'uint256', name: 'poolTotal', type: 'uint256' }], name: 'DonationReceived', type: 'event' },
  { inputs: [{ indexed: true, internalType: 'address', name: 'token', type: 'address' }, { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' }, { indexed: true, internalType: 'address', name: 'charity', type: 'address' }], name: 'PoolSwept', type: 'event' },
];