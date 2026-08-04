import { useAccount } from 'wagmi';
import { createPublicClient, formatUnits, http } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { useState, useEffect, useCallback } from 'react';
import { ACTIVE_CHAIN, KNOWN_TOKENS } from '../utils/config.js';

// Minimal ERC20 ABI for balanceOf + symbol + decimals
const MIN_ERC20 = [
  { inputs: [{ internalType: 'address', name: 'account', type: 'address' }], name: 'balanceOf', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'symbol', outputs: [{ internalType: 'string', name: '', type: 'string' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'decimals', outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }], stateMutability: 'view', type: 'function' },
];

const publicClient = createPublicClient({
  chain: polygonAmoy,
  transport: http(ACTIVE_CHAIN.rpcUrl),
});

export default function useDustScanner() {
  const { address, isConnected } = useAccount();
  const [dustTokens, setDustTokens] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);

  // Pre-configured known token addresses
  const knownTokenAddresses = Object.entries(KNOWN_TOKENS)
    .filter(([key]) => key !== 'native')
    .map(([addr]) => addr);

  const scan = useCallback(async () => {
    if (!isConnected || !address) return;
    setScanning(true);
    setError(null);

    try {
      const results = [];

      // 1) Native token (POL)
      const nativeBalance = await publicClient.getBalance({ address });
      if (nativeBalance > 0n) {
        const nativeFormatted = formatUnits(nativeBalance, ACTIVE_CHAIN.nativeCurrency.decimals);
        const nativeValue = parseFloat(nativeFormatted);
        if (nativeValue < 10) { // under $10 = dust territory
          results.push({
            address: 'native',
            symbol: 'POL',
            name: 'Polygon',
            decimals: 18,
            balance: nativeBalance,
            balanceFormatted: nativeFormatted,
            usdEstimate: nativeValue * 0.7, // rough POL price estimate
            isDonatable: true,
          });
        }
      }

      // 2) Known ERC20 tokens
      for (const tokenAddr of knownTokenAddresses) {
        try {
          console.log('Scanning token:', tokenAddr);
          const [balance, symbol, decimals] = await Promise.all([
            publicClient.readContract({ address: tokenAddr, abi: MIN_ERC20, functionName: 'balanceOf', args: [address] }),
            publicClient.readContract({ address: tokenAddr, abi: MIN_ERC20, functionName: 'symbol' }),
            publicClient.readContract({ address: tokenAddr, abi: MIN_ERC20, functionName: 'decimals' }),
          ]);

          if (balance > 0n) {
            const formatted = formatUnits(balance, decimals);
            const tokenInfo = KNOWN_TOKENS[tokenAddr.toLowerCase()];
            const value = parseFloat(formatted);
            const isDust = value < 100; // increased threshold for testing

            results.push({
              address: tokenAddr,
              symbol: tokenInfo?.symbol || symbol,
              name: tokenInfo?.name || symbol,
              decimals,
              balance,
              balanceFormatted: formatted,
              logo: tokenInfo?.logo || null,
              usdEstimate: isDust ? value : null,
              isDonatable: isDust,
            });
          }
        } catch (e) {
          console.warn('Token scan error for', tokenAddr, e);
        }
      }

      // 3) Sort: most valuable first (so dust stands out at the bottom)
      results.sort((a, b) => Number(b.balance) - Number(a.balance));
      setDustTokens(results.filter(t => t.isDonatable));
    } catch (e) {
      setError(e.message);
    } finally {
      setScanning(false);
    }
  }, [address, isConnected]);

  useEffect(() => {
    if (isConnected) scan();
  }, [isConnected, scan]);

  return { dustTokens, scanning, error, rescan: scan };
}
