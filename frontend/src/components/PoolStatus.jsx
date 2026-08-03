import { useReadContract, useBlockNumber } from 'wagmi';
import { formatUnits } from 'viem';
import { useState, useEffect } from 'react';
import { ACTIVE_CHAIN, AGGREGATOR_ABI, KNOWN_TOKENS } from '../utils/config.js';

export default function PoolStatus() {
  const [eventLogs, setEventLogs] = useState([]);

  // Read sweeps by checking PoolSwept events
  const { data: blockNumber } = useBlockNumber({ chainId: ACTIVE_CHAIN.chainId });

  useEffect(() => {
    if (!blockNumber) return;
    // In a real app, use a proper event indexer (TheGraph, etc.)
    // For MVP, we just show the contract state
  }, [blockNumber]);

  // Show read-only state from the aggregator
  return (
    <div style={{ marginTop: 32 }}>
      <h3 style={{ fontSize: 14, fontWeight: 600, color: '#888', marginBottom: 12 }}>
        Pool Status
      </h3>
      <PoolInfoDisplay />
    </div>
  );
}

function PoolInfoDisplay() {
  const { data: lifetimeRaw } = useReadContract({
    address: ACTIVE_CHAIN.aggregatorAddress,
    abi: AGGREGATOR_ABI,
    functionName: 'lifetimeDonated',
    args: [getUsdcAddress()],
    chainId: ACTIVE_CHAIN.chainId,
  });

  const { data: poolRaw } = useReadContract({
    address: ACTIVE_CHAIN.aggregatorAddress,
    abi: AGGREGATOR_ABI,
    functionName: 'poolBalances',
    args: [getUsdcAddress()],
    chainId: ACTIVE_CHAIN.chainId,
  });

  const lifetime = lifetimeRaw ? parseFloat(formatUnits(lifetimeRaw, 6)).toFixed(2) : '—';
  const pool = poolRaw ? parseFloat(formatUnits(poolRaw, 6)).toFixed(2) : '—';

  return (
    <div style={{
      display: 'flex', gap: 16, flexWrap: 'wrap',
    }}>
      <StatCard label="Lifetime Donated (USDC)" value={`$${lifetime}`} color="#22c55e" />
      <StatCard label="Current Pool (USDC)" value={`$${pool}`} color="#6366f1" />
      <StatCard label="Sweep Threshold" value="$50" color="#f59e0b" />
    </div>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={{
      flex: 1, minWidth: 160,
      padding: 16, borderRadius: 12,
      background: 'rgba(255,255,255,0.03)',
      border: `1px solid rgba(255,255,255,0.06)`,
    }}>
      <p style={{ margin: 0, fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 1 }}>
        {label}
      </p>
      <p style={{ margin: '8px 0 0', fontSize: 24, fontWeight: 700, color }}>
        {value}
      </p>
    </div>
  );
}

// Helper to get the first known USDC address for the current chain
function getUsdcAddress() {
  const usdcEntry = Object.entries(KNOWN_TOKENS)
    .find(([, v]) => v.symbol === 'USDC');
  return usdcEntry ? usdcEntry[0] : '0x0000000000000000000000000000000000000000';
}