import { useAccount, useBalance, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import useDustScanner from '../hooks/useDustScanner.js';
import useDonate from '../hooks/useDonate.js';
import TokenRow from './TokenRow.jsx';
import PoolStatus from './PoolStatus.jsx';
import { ACTIVE_CHAIN, AGGREGATOR_ABI, SWEEP_THRESHOLD_DISPLAY } from '../utils/config.js';

export default function DustScanner() {
  const { address } = useAccount();
  const { dustTokens, scanning, error: scanError, rescan } = useDustScanner();
  const { donate, step, isSigning, error: donateError, reset } = useDonate();

  // Read charity address from contract
  const { data: charity } = useReadContract({
    address: ACTIVE_CHAIN.aggregatorAddress,
    abi: AGGREGATOR_ABI,
    functionName: 'charity',
    chainId: ACTIVE_CHAIN.chainId,
  });

  // Read pool balances for first few dust tokens
  const { data: poolBalance } = useReadContract({
    address: ACTIVE_CHAIN.aggregatorAddress,
    abi: AGGREGATOR_ABI,
    functionName: 'poolBalances',
    args: dustTokens.length > 0 ? [dustTokens[0].address] : undefined,
    chainId: ACTIVE_CHAIN.chainId,
  });

  if (!ACTIVE_CHAIN.aggregatorAddress || ACTIVE_CHAIN.aggregatorAddress === '0x0000000000000000000000000000000000000000') {
    return (
      <div style={{
        textAlign: 'center', marginTop: 60,
        padding: 40, background: 'rgba(255,255,255,0.04)',
        borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🏗️</div>
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: '0 0 8px' }}>
          Contract not deployed yet
        </h2>
        <p style={{ color: '#999', fontSize: 14 }}>
          Deploy the DustDonateAggregator contract and update the address in config.js.
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Header stats */}
      <div style={{
        display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap',
      }}>
        <div style={{
          flex: 1, minWidth: 150, padding: 16,
          background: 'rgba(99,102,241,0.1)', borderRadius: 12,
          border: '1px solid rgba(99,102,241,0.2)',
        }}>
          <p style={{ margin: 0, fontSize: 12, color: '#888', textTransform: 'uppercase', letterSpacing: 1 }}>
            Your Dust
          </p>
          <p style={{ margin: '8px 0 0', fontSize: 28, fontWeight: 700 }}>
            {dustTokens.length}
          </p>
          <p style={{ margin: 0, fontSize: 12, color: '#666' }}>
            tokens under $10
          </p>
        </div>

        <div style={{
          flex: 1, minWidth: 150, padding: 16,
          background: 'rgba(34,197,94,0.1)', borderRadius: 12,
          border: '1px solid rgba(34,197,94,0.2)',
        }}>
          <p style={{ margin: 0, fontSize: 12, color: '#888', textTransform: 'uppercase', letterSpacing: 1 }}>
            Charity
          </p>
          <p style={{ margin: '8px 0 0', fontSize: 14, fontWeight: 500, wordBreak: 'break-all' }}>
            {charity ? `${charity.slice(0, 6)}...${charity.slice(-4)}` : 'Not set'}
          </p>
          {charity && (
            <a
              href={`${ACTIVE_CHAIN.explorer}/address/${charity}`}
              target="_blank" rel="noreferrer"
              style={{ color: '#6366f1', fontSize: 12, textDecoration: 'none' }}
            >
              View on explorer →
            </a>
          )}
        </div>

        <div style={{
          flex: 1, minWidth: 150, padding: 16,
          background: 'rgba(251,191,36,0.1)', borderRadius: 12,
          border: '1px solid rgba(251,191,36,0.2)',
        }}>
          <p style={{ margin: 0, fontSize: 12, color: '#888', textTransform: 'uppercase', letterSpacing: 1 }}>
            Sweep Threshold
          </p>
          <p style={{ margin: '8px 0 0', fontSize: 28, fontWeight: 700 }}>
            ${SWEEP_THRESHOLD_DISPLAY}
          </p>
          <p style={{ margin: 0, fontSize: 12, color: '#666' }}>
            triggers auto-donation
          </p>
        </div>
      </div>

      {/* Donation status indicator */}
      {donateError && (
        <div style={{
          padding: '12px 16px', borderRadius: 12, marginBottom: 16,
          background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
          color: '#f87171', fontSize: 14,
        }}>
          ❌ {donateError}
          <button onClick={reset} style={{
            marginLeft: 12, background: 'none', border: 'none',
            color: '#6366f1', cursor: 'pointer', fontSize: 13,
          }}>
            Dismiss
          </button>
        </div>
      )}

      {/* Scanning state */}
      {scanning && (
        <div style={{
          textAlign: 'center', padding: 32,
          color: '#888', fontSize: 14,
        }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
          Scanning your wallet for dust...
        </div>
      )}

      {/* Donation progress */}
      {step !== 'idle' && step !== 'done' && (
        <div style={{
          padding: 16, borderRadius: 12, marginBottom: 16,
          background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.3)',
          textAlign: 'center',
        }}>
          <p style={{ margin: 0, fontSize: 14 }}>
            {step === 'approving' && '⏳ Approving token spend...'}
            {step === 'approve_tx' && '⏳ Waiting for approval confirmation...'}
            {step === 'donating' && '⏳ Depositing to donation pool...'}
          </p>
        </div>
      )}

      {step === 'done' && (
        <div style={{
          padding: 16, borderRadius: 12, marginBottom: 16,
          background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)',
          textAlign: 'center',
        }}>
          <p style={{ margin: 0, fontSize: 14, color: '#4ade80' }}>
            ✅ Dust donated! It'll be auto-swept to charity once the pool hits ${SWEEP_THRESHOLD_DISPLAY}.
          </p>
          <button onClick={reset} style={{
            marginTop: 8, padding: '6px 16px', borderRadius: 8,
            background: '#6366f1', color: '#fff', border: 'none',
            fontSize: 13, cursor: 'pointer',
          }}>
            Donate More
          </button>
        </div>
      )}

      {/* Dust token list */}
      {!scanning && dustTokens.length === 0 && (
        <div style={{
          textAlign: 'center', marginTop: 40,
          padding: 40, background: 'rgba(255,255,255,0.04)',
          borderRadius: 16,
        }}>
          <p style={{ fontSize: 14, color: '#888' }}>
            ✨ No dust found! Your wallet is clean.
          </p>
          <button onClick={rescan} style={{
            marginTop: 8, padding: '8px 20px', borderRadius: 8,
            background: 'transparent', color: '#6366f1',
            border: '1px solid #6366f1', cursor: 'pointer', fontSize: 13,
          }}>
            Rescan
          </button>
        </div>
      )}

      {/* Token rows */}
      {dustTokens.length > 0 && (
        <>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            marginBottom: 12,
          }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#ccc' }}>
              Donatable Dust ({dustTokens.length})
            </h3>
            <button onClick={rescan} style={{
              padding: '6px 14px', borderRadius: 8,
              background: 'transparent', color: '#888',
              border: '1px solid rgba(255,255,255,0.1)',
              cursor: 'pointer', fontSize: 12,
            }}>
              ↻ Rescan
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {dustTokens.map((token) => (
              <TokenRow
                key={token.address}
                token={token}
                onDonate={(amount) => donate(token.address, amount, token.decimals)}
                disabled={step !== 'idle'}
              />
            ))}
          </div>

          {/* Donate All button */}
          {dustTokens.length > 1 && step === 'idle' && (
            <button
              onClick={async () => {
                for (const t of dustTokens) {
                  await donate(t.address, t.balance, t.decimals);
                }
              }}
              disabled={isSigning}
              style={{
                width: '100%', marginTop: 16, padding: '14px',
                borderRadius: 12, background: '#6366f1', color: '#fff',
                border: 'none', fontSize: 15, fontWeight: 600,
                cursor: 'pointer', opacity: isSigning ? 0.5 : 1,
              }}
            >
              {isSigning ? 'Processing...' : `Donate All Dust`}
            </button>
          )}
        </>
      )}

      {/* Pool status (if deployed) */}
      <PoolStatus />
    </div>
  );
}