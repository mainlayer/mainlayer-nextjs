import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { WithMainlayerAuthOptions } from './types';

const DEFAULT_BASE_URL = 'https://api.mainlayer.fr';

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
export function withMainlayerAuth(
  options: WithMainlayerAuthOptions
): (request: NextRequest) => Promise<NextResponse> {
  const {
    resourceId,
    apiKey,
    walletExtractor,
    authUrl,
    paymentUrl,
    baseUrl = DEFAULT_BASE_URL,
    onAccessDenied,
  } = options;

  return async function mainlayerMiddleware(
    request: NextRequest
  ): Promise<NextResponse> {
    const pathname = request.nextUrl.pathname;

    // ── 1. Extract wallet ──────────────────────────────────────────────────
    const wallet = walletExtractor
      ? walletExtractor(request as unknown as Request)
      : request.headers.get('x-wallet-address');

    if (!wallet) {
      onAccessDenied?.({ reason: 'no_wallet', resourceId, pathname });

      if (authUrl) {
        const redirectUrl = new URL(authUrl, request.url);
        redirectUrl.searchParams.set('next', pathname);
        return NextResponse.redirect(redirectUrl);
      }

      return NextResponse.json(
        { error: 'authentication_required', message: 'Wallet address is required.' },
        { status: 401 }
      );
    }

    // ── 2. Check entitlement ───────────────────────────────────────────────
    let hasAccess = false;
    try {
      const checkUrl = new URL('/entitlements/check', baseUrl);
      checkUrl.searchParams.set('resource_id', resourceId);
      checkUrl.searchParams.set('payer_wallet', wallet);

      const res = await fetch(checkUrl.toString(), {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>;
        hasAccess =
          data.has_access === true ||
          data.hasAccess === true ||
          data.granted === true ||
          res.status === 200;
      } else if (res.status === 404) {
        hasAccess = false;
      } else {
        // Fail open or closed? We fail closed (deny) on API errors to be safe.
        onAccessDenied?.({ reason: 'api_error', resourceId, wallet, pathname });
        return NextResponse.json(
          { error: 'service_unavailable', message: 'Unable to verify access at this time.' },
          { status: 503 }
        );
      }
    } catch (err) {
      onAccessDenied?.({ reason: 'api_error', resourceId, wallet, pathname, error: err });
      return NextResponse.json(
        { error: 'service_unavailable', message: 'Unable to verify access at this time.' },
        { status: 503 }
      );
    }

    // ── 3. Allow or redirect/deny ──────────────────────────────────────────
    if (hasAccess) {
      // Forward wallet to the downstream handler so it doesn't need re-extraction
      const response = NextResponse.next();
      response.headers.set('x-mainlayer-wallet', wallet);
      response.headers.set('x-mainlayer-resource', resourceId);
      return response;
    }

    onAccessDenied?.({ reason: 'payment_required', resourceId, wallet, pathname });

    if (paymentUrl) {
      const redirectUrl = new URL(paymentUrl, request.url);
      redirectUrl.searchParams.set('resource', resourceId);
      redirectUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(redirectUrl);
    }

    return NextResponse.json(
      {
        error: 'payment_required',
        message: 'Access to this resource requires a Mainlayer payment.',
        resource_id: resourceId,
      },
      { status: 402 }
    );
  };
}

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
export function composeMainlayerAuth(
  ...middlewares: Array<(req: NextRequest) => Promise<NextResponse>>
): (request: NextRequest) => Promise<NextResponse> {
  return async function composed(request: NextRequest): Promise<NextResponse> {
    for (const mw of middlewares) {
      const result = await mw(request);
      // If any middleware returns a non-next response, short-circuit
      if (result.status !== 200 || !result.headers.get('x-mainlayer-wallet')) {
        // Check if it's a redirect or error
        if (result.status !== 200) return result;
      }
    }
    return NextResponse.next();
  };
}
