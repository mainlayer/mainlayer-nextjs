import { NextRequest, NextResponse } from 'next/server';
import { W as WithMainlayerAuthOptions } from './index-DpCQkoEG.cjs';
export { A as AccessDeniedInfo, C as CheckAccessOptions, a as CreatePaymentActionOptions, E as EntitlementCheckResult, b as EntitlementRecord, M as MainlayerConfig, c as MainlayerContextValue, d as MainlayerError, e as MainlayerProvider, f as MainlayerProviderProps, g as MainlayerResource, P as PayOptions, h as PayResult, i as PaymentActionInput, j as PaymentActionResult, U as UseAccessOptions, k as UseAccessResult, l as UseMainlayerOptions, m as UseMainlayerResult, n as UsePaymentOptions, o as UsePaymentResult, u as useAccess, p as useMainlayer, q as useMainlayerContext, r as usePayment } from './index-DpCQkoEG.cjs';
import 'react/jsx-runtime';

/**
 * Creates a Next.js middleware function that gates routes behind Mainlayer
 * payment checks.
 *
 * Compatible with both the App Router and Pages Router.
 *
 * @example
 * ```ts
 * // middleware.ts (project root)
 * import { withMainlayerAuth } from '@mainlayer/nextjs'
 *
 * export default withMainlayerAuth({
 *   resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *   apiKey: process.env.MAINLAYER_API_KEY!,
 *   paymentUrl: '/upgrade',
 * })
 *
 * export const config = {
 *   matcher: ['/api/premium/:path*', '/premium/:path*'],
 * }
 * ```
 *
 * Custom wallet extractor:
 * ```ts
 * export default withMainlayerAuth({
 *   resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *   apiKey: process.env.MAINLAYER_API_KEY!,
 *   walletExtractor: (req) => req.cookies.get('wallet')?.value,
 *   paymentUrl: '/upgrade',
 * })
 * ```
 */
declare function withMainlayerAuth(options: WithMainlayerAuthOptions): (request: NextRequest) => Promise<NextResponse>;
/**
 * Compose multiple withMainlayerAuth instances — all must pass.
 * Useful when a route requires access to multiple resources.
 *
 * @example
 * ```ts
 * export default composeMainlayerAuth(
 *   withMainlayerAuth({ resourceId: 'res_base', apiKey, paymentUrl: '/upgrade' }),
 *   withMainlayerAuth({ resourceId: 'res_pro', apiKey, paymentUrl: '/upgrade-pro' }),
 * )
 * ```
 */
declare function composeMainlayerAuth(...middlewares: Array<(req: NextRequest) => Promise<NextResponse>>): (request: NextRequest) => Promise<NextResponse>;

export { WithMainlayerAuthOptions, composeMainlayerAuth, withMainlayerAuth };
