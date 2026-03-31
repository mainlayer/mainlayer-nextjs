/**
 * @mainlayer/nextjs — Client-side exports
 *
 * Import these in Client Components (`'use client'`).
 * They are safe to bundle in the browser.
 */

export { MainlayerProvider, useMainlayerContext } from './MainlayerProvider';
export { useAccess } from './use-access';
export { usePayment } from './use-payment';
export { useMainlayer } from './use-mainlayer';
export { useSubscription } from './use-subscription';

export type {
  UseAccessOptions,
  UseAccessResult,
  UsePaymentOptions,
  UsePaymentResult,
  UseMainlayerOptions,
  UseMainlayerResult,
  MainlayerProviderProps,
  MainlayerContextValue,
  EntitlementRecord,
  PayResult,
} from '../types';
export type { UseSubscriptionOptions, UseSubscriptionResult } from './use-subscription';
