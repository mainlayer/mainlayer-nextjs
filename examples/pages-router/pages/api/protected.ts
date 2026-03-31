import type { NextApiRequest, NextApiResponse } from 'next';
import { checkAccess } from '@mainlayer/nextjs/server';

/**
 * Pages Router API Route — protected with Mainlayer access check.
 *
 * For route-level middleware in the Pages Router, use
 * `withMainlayerAuth` in your custom `_middleware.ts` (Next 12 style) or
 * apply the middleware pattern shown below for per-route protection.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const wallet =
    (req.headers['x-wallet-address'] as string | undefined) ??
    (req.cookies['wallet'] as string | undefined);

  if (!wallet) {
    return res.status(401).json({ error: 'authentication_required' });
  }

  const { hasAccess, entitlement } = await checkAccess({
    resourceId: process.env.MAINLAYER_RESOURCE_ID!,
    payerWallet: wallet,
    apiKey: process.env.MAINLAYER_API_KEY!,
  });

  if (!hasAccess) {
    return res.status(402).json({
      error: 'payment_required',
      message: 'Purchase access to view this content.',
      resource_id: process.env.MAINLAYER_RESOURCE_ID,
    });
  }

  return res.status(200).json({
    data: {
      message: 'Welcome to the premium API!',
      wallet,
      entitlement,
    },
  });
}
