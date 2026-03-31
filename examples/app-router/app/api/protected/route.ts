import { checkAccess } from '@mainlayer/nextjs/server';
import type { NextRequest } from 'next/server';

/**
 * Protected API Route Handler.
 *
 * Demonstrates server-side access checking inside a Route Handler.
 * The middleware (middleware.ts) already gates this route — this shows
 * how to use checkAccess for fine-grained per-request logic.
 */
export async function GET(request: NextRequest) {
  // The middleware forwards the wallet via x-mainlayer-wallet after verification.
  // We can also re-read the original header for secondary checks.
  const wallet =
    request.headers.get('x-mainlayer-wallet') ??
    request.headers.get('x-wallet-address');

  if (!wallet) {
    return Response.json(
      { error: 'authentication_required' },
      { status: 401 }
    );
  }

  const { hasAccess, entitlement } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  });

  if (!hasAccess) {
    return Response.json(
      {
        error: 'payment_required',
        message: 'Purchase access to view this content.',
        resource_id: process.env.MAINLAYER_RESOURCE_ID,
      },
      { status: 402 }
    );
  }

  return Response.json({
    data: {
      message: 'Welcome to the premium API!',
      wallet,
      entitlement,
      timestamp: new Date().toISOString(),
    },
  });
}
