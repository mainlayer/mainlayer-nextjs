/**
 * @mainlayer/nextjs/server
 *
 * Server-only exports — safe to use in Route Handlers, Server Components,
 * Server Actions, and middleware.ts.
 *
 * Do NOT import this module in Client Components or anywhere that ends up in
 * a browser bundle.
 */

export { checkAccess, executePayment } from './check-access';
export { createPaymentAction, createAccessAndPayAction } from './actions';
export { withMainlayer } from './with-mainlayer';
export { MainlayerError } from '../types';
export type {
  CheckAccessOptions,
  EntitlementCheckResult,
  EntitlementRecord,
  CreatePaymentActionOptions,
  PaymentActionInput,
  PaymentActionResult,
  PayOptions,
  PayResult,
  MainlayerConfig,
  MainlayerResource,
} from '../types';
export type { WithMainlayerOptions } from './with-mainlayer';
