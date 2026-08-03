import { useState, useCallback } from 'react';
import { useWriteContract, useWaitForTransactionReceipt, usePublicClient, useSendTransaction } from 'wagmi';
import { erc20Abi, maxUint256 } from 'viem';
import { ACTIVE_CHAIN, AGGREGATOR_ABI } from '../utils/config.js';

async function getGasOverrides(client) {
  // Amoy testnet requires min 2.5 gwei for tip — wagmi default can be too low
  const fee = await client.estimateFeesPerGas();
  const minTip = 2500000000n; // 2.5 gwei
  return {
    maxFeePerGas: fee.maxFeePerGas,
    maxPriorityFeePerGas:
      fee.maxPriorityFeePerGas < minTip ? minTip : fee.maxPriorityFeePerGas,
  };
}

export default function useDonate() {
  const publicClient = usePublicClient();
  const { writeContractAsync, data: hash, isPending: isSigning } = useWriteContract();
  const { sendTransactionAsync } = useSendTransaction();
  const [step, setStep] = useState('idle'); // idle | approving | approve_tx | donating | done | error
  const [error, setError] = useState(null);

  // Watch for tx receipt
  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({ hash });

  const donate = useCallback(async (tokenAddress, amount, decimals) => {
    const aggregator = ACTIVE_CHAIN.aggregatorAddress;
    if (aggregator === '0x0000000000000000000000000000000000000000') {
      setError('Aggregator not deployed yet. Deploy first!');
      setStep('error');
      return;
    }

    try {
      setStep('approving');
      setError(null);

      const gas = await getGasOverrides(publicClient);

      if (tokenAddress === 'native') {
        // ── Native POL donation ──
        // No approval needed — just send POL to the contract (triggers receive())
        setStep('donating');
        const txHash = await sendTransactionAsync({
          to: aggregator,
          value: amount,
          ...gas,
        });

        await publicClient.waitForTransactionReceipt({ hash: txHash });
        setStep('done');
      } else {
        // ── ERC20 token donation ──

        // 1) Approve token spend
        // Use exact amount to avoid leaving approvals hanging
        const approveHash = await writeContractAsync({
          address: tokenAddress,
          abi: erc20Abi,
          functionName: 'approve',
          args: [aggregator, amount],
          ...gas,
        });
        setStep('approve_tx');

        // Wait for approval
        await publicClient.waitForTransactionReceipt({ hash: approveHash });

        // 2) Donate
        setStep('donating');
        const donateHash = await writeContractAsync({
          address: aggregator,
          abi: AGGREGATOR_ABI,
          functionName: 'donate',
          args: [tokenAddress, amount],
          ...gas,
        });

        // Wait for donation tx
        await publicClient.waitForTransactionReceipt({ hash: donateHash });
        setStep('done');
      }
    } catch (e) {
      setError(e?.shortMessage || e.message || 'Transaction failed');
      setStep('error');
    }
  }, [writeContractAsync, sendTransactionAsync, publicClient]);

  const reset = useCallback(() => {
    setStep('idle');
    setError(null);
  }, []);

  return { donate, step, isSigning, isConfirming, isConfirmed, error, reset };
}