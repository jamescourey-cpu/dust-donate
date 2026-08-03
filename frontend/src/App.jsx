import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import DustScanner from './components/DustScanner.jsx';
import { ACTIVE_CHAIN } from './utils/config.js';

export default function App() {
  const { isConnected } = useAccount();

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)',
      color: '#fff',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    }}>
      {/* Header */}
      <header style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.08)',
        maxWidth: 800, margin: '0 auto',
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
            🦟 Dust Donate
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#888', fontWeight: 300 }}>
            {ACTIVE_CHAIN.name}
          </p>
        </div>
        <ConnectButton />
      </header>

      {/* Body */}
      <main style={{ maxWidth: 800, margin: '0 auto', padding: '24px' }}>
        {!isConnected ? (
          <div style={{
            textAlign: 'center', marginTop: 120,
            padding: 40, background: 'rgba(255,255,255,0.04)',
            borderRadius: 16, border: '1px solid rgba(255,255,255,0.06)',
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🦟</div>
            <h2 style={{ fontSize: 20, fontWeight: 600, margin: '0 0 8px' }}>
              Turn your crypto dust into impact
            </h2>
            <p style={{ color: '#999', fontSize: 14, maxWidth: 400, margin: '0 auto 20px' }}>
              Those tiny balances left in your wallet? The ones not worth the gas to move?
              Donate them. Aggregated with others, they actually make a difference.
            </p>
            <button
              onClick={() => document.querySelector('[data-testid=rk-connect-button]')?.click()}
              style={{
                padding: '12px 32px', borderRadius: 12,
                background: '#6366f1', color: '#fff',
                border: 'none', fontSize: 15, fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Connect Wallet
            </button>
          </div>
        ) : (
          <DustScanner />
        )}
      </main>

      {/* Footer */}
      <footer style={{
        textAlign: 'center', padding: 20, color: '#555',
        fontSize: 12, maxWidth: 800, margin: '40px auto 0',
      }}>
        <p style={{ margin: 0 }}>
          Protocol fee: 2% · Auto-sweeps to charity when pool &ge; 50 USDC
        </p>
      </footer>
    </div>
  );
}