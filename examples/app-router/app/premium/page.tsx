'use client';

import { useMainlayer } from '@mainlayer/nextjs';
import { useState } from 'react';

/**
 * Premium Page — App Router example.
 *
 * Shows:
 *  1. Real-time access state via useMainlayer
 *  2. Pay-to-unlock button
 *  3. Refreshing access after payment
 */
export default function PremiumPage() {
  // In a real app you'd get the wallet from a wallet connection library
  // (e.g., wagmi, ethers, or a custom hook).
  const [wallet] = useState<string | null>(
    typeof window !== 'undefined'
      ? window.localStorage.getItem('wallet')
      : null
  );

  const {
    hasAccess,
    isLoading,
    isPaying,
    isSuccess,
    error,
    pay,
    refresh,
  } = useMainlayer({
    resourceId: process.env.NEXT_PUBLIC_MAINLAYER_RESOURCE_ID!,
    wallet,
    onPaySuccess: () => {
      // Refresh access state after successful payment
      setTimeout(refresh, 1000);
    },
    onPayError: (err) => {
      console.error('Payment failed:', err);
    },
  });

  if (!wallet) {
    return (
      <main style={{ padding: '2rem' }}>
        <h1>Premium Content</h1>
        <p>Please connect your wallet to access this page.</p>
        <button onClick={() => alert('Connect wallet here')}>
          Connect Wallet
        </button>
      </main>
    );
  }

  return (
    <main style={{ padding: '2rem' }}>
      <h1>Premium Content</h1>

      {isLoading && <p>Checking your access...</p>}

      {!isLoading && hasAccess && (
        <div>
          <p style={{ color: 'green' }}>You have access!</p>
          <section>
            <h2>Exclusive Content</h2>
            <p>This content is only visible to paid members.</p>
          </section>
        </div>
      )}

      {!isLoading && !hasAccess && (
        <div>
          <p>This content requires a Mainlayer payment.</p>

          {error && (
            <p style={{ color: 'red' }}>
              Error: {error.message}
            </p>
          )}

          {isSuccess ? (
            <p style={{ color: 'green' }}>
              Payment successful! Refreshing access...
            </p>
          ) : (
            <button
              onClick={pay}
              disabled={isPaying}
              style={{
                padding: '0.75rem 1.5rem',
                background: '#2563eb',
                color: '#fff',
                border: 'none',
                borderRadius: '0.375rem',
                cursor: isPaying ? 'not-allowed' : 'pointer',
              }}
            >
              {isPaying ? 'Processing payment...' : 'Pay with Mainlayer'}
            </button>
          )}
        </div>
      )}
    </main>
  );
}
