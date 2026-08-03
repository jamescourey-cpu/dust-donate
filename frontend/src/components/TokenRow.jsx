import { useState } from 'react';
import { parseUnits } from 'viem';

export default function TokenRow({ token, onDonate, disabled }) {
  const [sending, setSending] = useState(false);
  const [amount, setAmount] = useState('');

  const maxFormatted = parseFloat(token.balanceFormatted).toFixed(
    token.decimals <= 6 ? 2 : 6
  );

  const handleDonate = async () => {
    const val = parseFloat(amount);
    if (!val || val <= 0) return;
    const rawAmount = val > parseFloat(token.balanceFormatted)
      ? token.balance
      : parseUnits(amount, token.decimals);
    setSending(true);
    try {
      await onDonate(rawAmount);
    } finally {
      setSending(false);
    }
  };

  const handleMax = () => {
    setAmount(maxFormatted);
  };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '12px 16px',
      background: 'rgba(255,255,255,0.04)',
      borderRadius: 12, border: '1px solid rgba(255,255,255,0.06)',
      transition: 'background 0.2s',
    }}>
      {/* Token icon */}
      <div style={{
        width: 36, height: 36, borderRadius: '50%',
        background: 'rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 18, flexShrink: 0, overflow: 'hidden',
      }}>
        {token.logo ? (
          <img src={token.logo} alt="" style={{ width: 24, height: 24 }} />
        ) : (
          token.symbol === 'POL' ? '🔷' : '🪙'
        )}
      </div>

      {/* Token info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{token.symbol}</div>
        <div style={{ fontSize: 12, color: '#888' }}>
          Balance: {maxFormatted} {token.symbol}
          {token.usdEstimate && (
            <span style={{ color: '#666' }}> ~${token.usdEstimate.toFixed(2)}</span>
          )}
        </div>
      </div>

      {/* Amount input */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          disabled={disabled || sending}
          min="0"
          step={token.decimals <= 6 ? '0.01' : '0.000001'}
          style={{
            width: 90, padding: '6px 10px', borderRadius: 8,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: '#fff', fontSize: 13, outline: 'none',
          }}
        />
        <button
          onClick={handleMax}
          disabled={disabled || sending}
          style={{
            padding: '4px 8px', borderRadius: 6,
            background: 'rgba(99,102,241,0.15)',
            color: '#818cf8', border: 'none',
            fontSize: 11, fontWeight: 600, cursor: 'pointer',
          }}
        >
          MAX
        </button>
        <button
          onClick={handleDonate}
          disabled={disabled || sending || !amount}
          style={{
            padding: '8px 16px', borderRadius: 8,
            background: sending
              ? 'rgba(99,102,241,0.3)'
              : 'rgba(99,102,241,0.2)',
            color: sending ? '#888' : '#818cf8',
            border: '1px solid rgba(99,102,241,0.3)',
            fontSize: 13, fontWeight: 500,
            cursor: sending || disabled || !amount ? 'default' : 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all 0.2s',
          }}
        >
          {sending ? 'Donating...' : 'Donate'}
        </button>
      </div>
    </div>
  );
}