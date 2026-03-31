'use server';

import { createPaymentAction, createAccessAndPayAction } from '@mainlayer/nextjs/server';

/**
 * Server Action: pay for access to the configured resource.
 *
 * Usage in a Client Component:
 * ```tsx
 * import { payForAccess } from '../actions'
 *
 * async function handlePay() {
 *   const result = await payForAccess({ payerWallet: userWallet })
 *   if (result.success) {
 *     router.refresh()
 *   }
 * }
 * ```
 */
export const payForAccess = createPaymentAction({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
});

/**
 * Server Action: check access and pay in one round-trip.
 * Returns hadAccess: true if the user already had access,
 * or paymentResult if a payment was attempted.
 */
export const getOrPayForAccess = createAccessAndPayAction({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
});
