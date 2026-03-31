/**
 * @mainlayer/nextjs
 *
 * Main entry point — re-exports both middleware and client-facing APIs.
 *
 * Server-only helpers (checkAccess, createPaymentAction, executePayment) are
 * intentionally NOT re-exported here to prevent them from accidentally landing
 * in client bundles. Import those from '@mainlayer/nextjs/server'.
 *
 * @example
 * ```ts
 * // Server-side (Route Handler, Server Action, Middleware)
 * import { checkAccess, createPaymentAction } from '@mainlayer/nextjs/server'
 *
 * // Client-side (Client Components)
 * import { useMainlayer, useAccess, usePayment, MainlayerProvider } from '@mainlayer/nextjs'
 *
 * // Middleware (middleware.ts at project root)
 * import { withMainlayerAuth } from '@mainlayer/nextjs'
 * ```
 */

// Middleware — used in middleware.ts (Edge runtime compatible)
export { withMainlayerAuth, composeMainlayerAuth } from './middleware';

// Client components & hooks
export { MainlayerProvider, useMainlayerContext } from './client/MainlayerProvider';
export { useAccess } from './client/use-access';
export { usePayment } from './client/use-payment';
export { useMainlayer } from './client/use-mainlayer';
export { useSubscription } from './client/use-subscription';

// Types (safe for both environments)
export type {
  // Config
  MainlayerConfig,
  MainlayerResource,

  // Middleware
  WithMainlayerAuthOptions,
  AccessDeniedInfo,

  // Server
  CheckAccessOptions,
  EntitlementCheckResult,
  EntitlementRecord,
  CreatePaymentActionOptions,
  PaymentActionInput,
  PaymentActionResult,
  PayOptions,
  PayResult,

  // Client / Hooks
  UseAccessOptions,
  UseAccessResult,
  UsePaymentOptions,
  UsePaymentResult,
  UseMainlayerOptions,
  UseMainlayerResult,
  MainlayerProviderProps,
  MainlayerContextValue,
} from './types';

// Re-export error class
export { MainlayerError } from './types';

// New hook types
export type { UseSubscriptionOptions, UseSubscriptionResult } from './client/use-subscription';

// withMainlayer HOC type (server-only, but the type is safe for both)
export type { WithMainlayerOptions } from './server/with-mainlayer';
