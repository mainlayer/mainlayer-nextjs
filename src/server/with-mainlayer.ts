import type { NextRequest } from 'next/server';
import { checkAccess } from './check-access';
import { MainlayerError } from '../types';

/** Options for the withMainlayer HOC. */
export interface WithMainlayerOptions {
  /** The Mainlayer resource ID to gate. */
  resourceId: string;
  /** Your server-side Mainlayer API key. */
  apiKey: string;
  /**
   * Extract the payer wallet from the incoming request.
   * Defaults to reading `x-mainlayer-wallet` first (set by middleware),
   * then falling back to `x-wallet-address`.
   */
  walletExtractor?: (req: NextRequest) => string | null | undefined;
  /** Mainlayer API base URL override. */
  baseUrl?: string;
}

type RouteHandler = (
  request: NextRequest,
  context?: { params?: Record<string, string | string[]> }
) => Response | Promise<Response>;

/**
 * Higher-order function that wraps a Next.js Route Handler with Mainlayer
 * payment enforcement.
 *
 * Place this in Route Handler files (`app/api/.../route.ts`) when you want
 * per-handler access control without relying on middleware.
 *
 * The wallet address is read from:
 * 1. `x-mainlayer-wallet` header (forwarded by `withMainlayerAuth` middleware)
 * 2. `x-wallet-address` header (raw client header)
 * 3. Your custom `walletExtractor` if provided
 *
 * @example
 * ```ts
 * // app/api/premium/route.ts
 * import { withMainlayer } from '@mainlayer/nextjs/server'
 * import type { NextRequest } from 'next/server'
 *
 * const options = {
 *   resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *   apiKey: process.env.MAINLAYER_API_KEY!,
 * }
 *
 * export const GET = withMainlayer(options, async (request) => {
 *   return Response.json({ data: 'premium content' })
 * })
 *
 * export const POST = withMainlayer(options, async (request) => {
 *   const body = await request.json()
 *   return Response.json({ received: body })
 * })
 * ```
 *
 * @example Custom wallet extractor (e.g. from a JWT or cookie):
 * ```ts
 * export const GET = withMainlayer(
 *   {
 *     resourceId: process.env.MAINLAYER_RESOURCE_ID!,
 *     apiKey: process.env.MAINLAYER_API_KEY!,
 *     walletExtractor: (req) => req.cookies.get('wallet')?.value,
 *   },
 *   async (request) => Response.json({ data: 'content' })
 * )
 * ```
 */
export function withMainlayer(
  options: WithMainlayerOptions,
  handler: RouteHandler
): RouteHandler {
  const { resourceId, apiKey, walletExtractor, baseUrl } = options;

  return async function wrappedHandler(
    request: NextRequest,
    context?: { params?: Record<string, string | string[]> }
  ): Promise<Response> {
    // ── 1. Extract wallet ─────────────────────────────────────────────────
    const wallet = walletExtractor
      ? walletExtractor(request)
      : (request.headers.get('x-mainlayer-wallet') ??
          request.headers.get('x-wallet-address'));

    if (!wallet) {
      return Response.json(
        { error: 'authentication_required', message: 'Wallet address is required.' },
        { status: 401 }
      );
    }

    // ── 2. Check entitlement ──────────────────────────────────────────────
    let hasAccess = false;
    try {
      const result = await checkAccess({ resourceId, payerWallet: wallet, apiKey, baseUrl });
      hasAccess = result.hasAccess;
    } catch (err: unknown) {
      if (err instanceof MainlayerError && err.code === 'NETWORK_ERROR') {
        return Response.json(
          { error: 'service_unavailable', message: 'Unable to verify access at this time.' },
          { status: 503 }
        );
      }
      return Response.json(
        { error: 'service_unavailable', message: 'Unable to verify access at this time.' },
        { status: 503 }
      );
    }

    if (!hasAccess) {
      return Response.json(
        {
          error: 'payment_required',
          message: 'Access to this resource requires a Mainlayer payment.',
          resource_id: resourceId,
        },
        { status: 402 }
      );
    }

    // ── 3. Call the inner handler ─────────────────────────────────────────
    return handler(request, context);
  };
}
