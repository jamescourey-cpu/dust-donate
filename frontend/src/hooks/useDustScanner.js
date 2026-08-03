import { useAccount, useBalance, useReadContract, useWriteContract, usePublicClient } from 'wagmi';
import { erc20Abi, isAddress, formatUnits, parseUnits } from 'viem';
import { useState, useEffect, useCallback } from 'react';
import { ACTIVE_CHAIN, KNOWN_TOKENS, AGGREGATOR_ABI, SWEEP_THRESHOLD_DISPLAY } from '../utils/config.js';

// Minimal ERC20 ABI for balanceOf + symbol + decimals
const MIN_ERC20 = [
  { inputs: [{ internalType: 'address', name: 'account', type: 'address' }], name: 'balanceOf', outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'symbol', outputs: [{ internalType: 'string', name: '', type: 'string' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'decimals', outputs: [{ internalType: 'uint8', name: '', type: 'uint8' }], stateMutability: 'view', type: 'function' },
];

export default function useDustScanner() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: ACTIVE_CHAIN.chainId });
  const [dustTokens, setDustTokens] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);

  // Native POL balance
  const { data: nativeBalance } = useBalance({
    address,
    chainId: ACTIVE_CHAIN.chainId,
  });

  // Pre-configured known token addresses
  const knownTokenAddresses = Object.entries(KNOWN_TOKENS)
    .filter(([key]) => key !== 'native')
    .map(([addr]) => addr);

  const scan = useCallback(async () => {
    if (!isConnected || !address || !publicClient) return;
    setScanning(true);
    setError(null);

    try {
      const results = [];

      // 1) Native token (POL)
      if (nativeBalance && nativeBalance.value > 0n) {
        const nativeValue = parseFloat(nativeBalance.formatted);
        if (nativeValue < 10) { // under $10 = dust territory
          results.push({
            address: 'native',
            symbol: 'POL',
            name: 'Polygon',
            decimals: 18,
            balance: nativeBalance.value,
            balanceFormatted: nativeBalance.formatted,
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
  }, [address, isConnected, publicClient, nativeBalance]);

  useEffect(() => {
    if (isConnected) scan();
  }, [isConnected, scan]);

  return { dustTokens, scanning, error, rescan: scan };
}