import type { UseMainlayerOptions, UseMainlayerResult } from '../types';
import { useAccess } from './use-access';
import { usePayment } from './use-payment';

/**
 * Combined hook that unifies access checking and payment in a single call.
 *
 * Use this when a component needs both to show the current access state and
 * provide a pay button without managing two separate hooks.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { useMainlayer } from '@mainlayer/nextjs'
 *
 * function PremiumGate({ resourceId, wallet, children }) {
 *   const { hasAccess, isLoading, pay, isPaying, error } = useMainlayer({
 *     resourceId,
 *     wallet,
 *     onPaySuccess: () => window.location.reload(),
 *   })
 *
 *   if (isLoading) return <div>Checking access…</div>
 *   if (hasAccess) return <>{children}</>
 *
 *   return (
 *     <div>
 *       <p>Purchase required</p>
 *       {error && <p className="error">{error.message}</p>}
 *       <button onClick={pay} disabled={isPaying}>
 *         {isPaying ? 'Processing…' : 'Pay with Mainlayer'}
 *       </button>
 *     </div>
 *   )
 * }
 * ```
 */
export function useMainlayer(options: UseMainlayerOptions): UseMainlayerResult {
  const {
    resourceId,
    wallet,
    baseUrl,
    refreshInterval,
    onPaySuccess,
    onPayError,
  } = options;

  const access = useAccess({ resourceId, wallet, baseUrl, refreshInterval });
  const payment = usePayment({
    resourceId,
    wallet,
    baseUrl,
    onSuccess: onPaySuccess,
    onError: onPayError,
  });

  return {
    // Access state
    hasAccess: access.hasAccess,
    entitlement: access.entitlement,
    isLoading: access.isLoading,
    error: access.error ?? payment.error,
    refresh: access.refresh,
    // Payment state
    pay: payment.pay,
    isPaying: payment.isPaying,
    isSuccess: payment.isSuccess,
    reset: payment.reset,
    resetPayment: payment.reset,
  };
}
