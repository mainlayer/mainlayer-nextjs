import type {
  CreatePaymentActionOptions,
  PaymentActionInput,
  PaymentActionResult,
} from '../types';
import { executePayment } from './check-access';

/**
 * Factory that creates a Next.js Server Action for processing Mainlayer
 * payments. Configure it once at the module level and export the result.
 *
 * @example
 * ```ts
 * // app/actions.ts
 * 'use server'
 * import { createPaymentAction } from '@mainlayer/nextjs/server'
 *
 * export const payForAccess = createPaymentAction({
 *   resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *   apiKey: process.env.MAINLAYER_API_KEY!,
 * })
 * ```
 *
 * Then in a Client Component:
 * ```tsx
 * 'use client'
 * import { payForAccess } from '../actions'
 *
 * function PayButton({ wallet }: { wallet: string }) {
 *   return (
 *     <form action={payForAccess.bind(null, { payerWallet: wallet })}>
 *       <button type="submit">Pay to Access</button>
 *     </form>
 *   )
 * }
 * ```
 */
export function createPaymentAction(
  opts: CreatePaymentActionOptions
): (input: PaymentActionInput) => Promise<PaymentActionResult> {
  const { resourceId, apiKey, baseUrl } = opts;

  return async function paymentAction(
    input: PaymentActionInput
  ): Promise<PaymentActionResult> {
    const { payerWallet } = input;

    if (!payerWallet) {
      return { success: false, error: 'payerWallet is required' };
    }

    try {
      const result = await executePayment({ resourceId, payerWallet, apiKey, baseUrl });
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return { success: false, error: message };
    }
  };
}

/**
 * Convenience Server Action that checks access and then optionally pays.
 * Returns the combined check + payment result.
 *
 * @example
 * ```ts
 * 'use server'
 * import { createAccessAndPayAction } from '@mainlayer/nextjs/server'
 *
 * export const getOrPayForAccess = createAccessAndPayAction({
 *   resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *   apiKey: process.env.MAINLAYER_API_KEY!,
 * })
 * ```
 */
export function createAccessAndPayAction(opts: CreatePaymentActionOptions): (input: PaymentActionInput) => Promise<{
  hadAccess: boolean;
  paymentResult?: PaymentActionResult;
  error?: string;
}> {
  const { resourceId, apiKey, baseUrl } = opts;

  return async function accessAndPayAction(input: PaymentActionInput) {
    const { payerWallet } = input;

    if (!payerWallet) {
      return { hadAccess: false, error: 'payerWallet is required' };
    }

    // Lazy import to avoid circular dependency at module evaluation time
    const { checkAccess } = await import('./check-access');

    try {
      const { hasAccess } = await checkAccess({ resourceId, payerWallet, apiKey, baseUrl });
      if (hasAccess) {
        return { hadAccess: true };
      }

      const paymentResult = await executePayment({ resourceId, payerWallet, apiKey, baseUrl });
      return { hadAccess: false, paymentResult };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return { hadAccess: false, error: message };
    }
  };
}
