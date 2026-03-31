import { useState, useCallback } from 'react';
import type { UsePaymentOptions, UsePaymentResult, PayResult } from '../types';
import { useMainlayerContext } from './MainlayerProvider';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

/**
 * React hook for processing Mainlayer payments from a Client Component.
 *
 * The payment is executed via a POST to `/pay`. For production applications,
 * consider routing through a Server Action or Route Handler instead of calling
 * the Mainlayer API directly from the browser, so your API key stays private.
 *
 * @example
 * ```tsx
 * 'use client'
 * import { usePayment } from '@mainlayer/nextjs'
 *
 * function BuyButton({ resourceId, wallet }) {
 *   const { pay, isPaying, isSuccess, error } = usePayment({
 *     resourceId,
 *     wallet,
 *     onSuccess: () => router.refresh(),
 *   })
 *
 *   return (
 *     <button onClick={pay} disabled={isPaying || isSuccess}>
 *       {isPaying ? 'Processing…' : isSuccess ? 'Purchased!' : 'Buy now'}
 *     </button>
 *   )
 * }
 * ```
 */
export function usePayment(options: UsePaymentOptions): UsePaymentResult {
  const ctx = useMainlayerContext();
  const {
    resourceId,
    wallet,
    baseUrl = ctx.baseUrl ?? DEFAULT_BASE_URL,
    onSuccess,
    onError,
  } = options;

  const [isPaying, setIsPaying] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const reset = useCallback(() => {
    setIsPaying(false);
    setIsSuccess(false);
    setError(null);
  }, []);

  const pay = useCallback(async () => {
    if (isPaying) return;

    if (!resourceId) {
      const err = new Error('resourceId is required');
      setError(err);
      onError?.(err);
      return;
    }

    if (!wallet) {
      const err = new Error('wallet is required to make a payment');
      setError(err);
      onError?.(err);
      return;
    }

    setIsPaying(true);
    setError(null);
    setIsSuccess(false);

    try {
      const res = await fetch(`${baseUrl}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resource_id: resourceId, payer_wallet: wallet }),
      });

      let data: Record<string, unknown> = {};
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        // Non-JSON response
      }

      if (!res.ok) {
        const message =
          (data.message as string) ||
          (data.error as string) ||
          `Payment failed (${res.status})`;
        throw new Error(message);
      }

      const result: PayResult = {
        success: true,
        transactionId: (data.transaction_id as string) || (data.id as string),
        ...data,
      };

      setIsSuccess(true);
      onSuccess?.(result);
    } catch (err: unknown) {
      const wrapped = err instanceof Error ? err : new Error(String(err));
      setError(wrapped);
      onError?.(wrapped);
    } finally {
      setIsPaying(false);
    }
  }, [isPaying, resourceId, wallet, baseUrl, onSuccess, onError]);

  return { pay, isPaying, isSuccess, error, reset };
}
