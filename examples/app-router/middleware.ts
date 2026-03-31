import { withMainlayerAuth } from '@mainlayer/nextjs';

/**
 * Mainlayer payment gate middleware.
 *
 * All routes matching the `config.matcher` will require a valid Mainlayer
 * entitlement before proceeding. Unpaid users are redirected to /upgrade.
 */
export default withMainlayerAuth({
  resourceId: process.env.MAINLAYER_RESOURCE_ID!,
  apiKey: process.env.MAINLAYER_API_KEY!,
  // Redirect users without payment to the upgrade page
  paymentUrl: '/upgrade',
  // Redirect users who haven't connected a wallet to the connect page
  authUrl: '/connect',
  // Log access-denied events (optional)
  onAccessDenied: ({ reason, wallet, pathname }) => {
    console.log(`[mainlayer] Access denied: ${reason} | wallet: ${wallet} | path: ${pathname}`);
  },
});

export const config = {
  // Protect all /api/premium and /premium routes
  matcher: ['/api/premium/:path*', '/premium/:path*'],
};
